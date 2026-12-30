import { clamp, mean } from '#shared/math.ts';
import { type GroundPoint, groundPoint } from '../machine/geometry.ts';
import { type Observation, TICK } from '../worksite/observation.ts';
import {
  angleGauge,
  type Exercise,
  type ExerciseStatus,
  type Gauge,
  type Marker,
  type Mistake,
  type Progress,
  RunningAverage,
  readMeasure,
  type TargetName,
  type Task,
  type ZoneMeasure,
} from './exercise.ts';

export interface StopTarget {
  readonly name: TargetName;
  readonly value: number;
  readonly tolerance: number;
  /** Seconds to stay still inside the zone. */
  readonly hold: number;
}

export interface StopsDefinition {
  readonly kind: 'stops';
  readonly measure: ZoneMeasure;
  /** Markers to stop at, in order. */
  readonly sequence: readonly StopTarget[];
  /** Raise the arm first: a lowest boom angle or a lowest height of the bucket. */
  readonly prepare?: { readonly boom: number } | { readonly clearance: number };
  /** How many times someone walks into the swing area. */
  readonly walkers?: number;
}

const STILL = 2;
/** Someone walks in once the arm has swung this far, in degrees, so a slow swing meets them too. */
const SWING_BEFORE_WALKER = 8;
const WALKER_SECONDS_TO_STOP = 1.8;
const WALKER_SECONDS_TO_LEAVE = 2.5;
const WALKER_DISTANCE = 3.4;

interface Walker {
  readonly at: GroundPoint;
  seconds: number;
  stillFor: number;
  isReported: boolean;
}

const measureSpeed = (observation: Observation, measure: ZoneMeasure): number =>
  Math.abs(observation.velocity[measure === 'attackAngle' ? 'bucket' : measure]);

/** Move one part of the arm to a marker and stop there without going past it. */
export class StopsExercise implements Exercise {
  readonly digging = null;
  readonly procedure = null;
  readonly #definition: StopsDefinition;
  readonly #total: number;
  readonly #queue: StopTarget[];
  readonly #accuracy = new RunningAverage();
  #done = 0;
  #isPrepared: boolean;
  #isSpoiled = false;
  /** False while the arm still has to leave the zone before the stop can count. */
  #isArmed = false;
  #approach: 1 | -1 | null = null;
  #heldFor = 0;
  #wasTouching = false;
  #isSwingingLow = false;
  #swung = 0;
  #walkersLeft: number;
  #walker: Walker | null = null;

  constructor(definition: StopsDefinition) {
    this.#definition = definition;
    this.#queue = [...definition.sequence];
    this.#total = definition.sequence.length;
    this.#isPrepared = definition.prepare === undefined;
    this.#walkersLeft = definition.walkers ?? 0;
  }

  get target(): StopTarget | null {
    return this.#queue[0] ?? null;
  }

  get measure(): ZoneMeasure {
    return this.#definition.measure;
  }

  get isArmed(): boolean {
    return this.#isArmed;
  }

  /** Where to go before trying a marker again: toward the other markers, because the arm has room there. */
  wayOutOf({ value, tolerance }: StopTarget): number {
    const middle = mean(this.#definition.sequence.map((other) => other.value));
    return value + (middle < value ? -3 : 3) * tolerance;
  }

  get isPrepared(): boolean {
    return this.#isPrepared;
  }

  get isPersonInArea(): boolean {
    return this.#walker !== null;
  }

  get status(): ExerciseStatus {
    return this.target ? 'running' : 'passed';
  }

  get progress(): Progress {
    return { done: this.#done, total: this.#total, unit: 'count' };
  }

  get accuracy(): number {
    return this.#accuracy.value;
  }

  get task(): Task {
    const { measure, prepare } = this.#definition;
    if (this.#walker) return { key: 'stopForPerson' };
    if (!this.#isPrepared)
      return { key: prepare && 'boom' in prepare ? 'raiseBoomFirst' : 'raiseBucketFirst' };
    if (!this.#isArmed) return { key: 'moveAway' };
    return { key: `stopAt.${measure}`, ...(this.target && { values: { target: this.target.name } }) };
  }

  get markers(): readonly Marker[] {
    const { measure } = this.#definition;
    const markers: Marker[] = [];
    const { target } = this;
    if (target) {
      const from = target.value - target.tolerance;
      markers.push({ kind: 'zone', measure, from, to: target.value + target.tolerance });
    }
    if (this.#walker) markers.push({ kind: 'person', at: this.#walker.at });
    return markers;
  }

  gaugeFor(observation: Observation): Gauge | null {
    const { target } = this;
    const { measure } = this.#definition;
    if (!target) return null;
    const { value, tolerance } = target;
    return angleGauge(observation, measure, { min: value - tolerance, max: value + tolerance });
  }

  update(observation: Observation): readonly Mistake[] {
    const mistakes: Mistake[] = [];
    const { target } = this;
    if (!target) return mistakes;

    const isTouching = observation.contact !== 'none';
    if (isTouching && !this.#wasTouching) {
      mistakes.push('touchedGround');
      this.#isSpoiled = true;
    }
    this.#wasTouching = isTouching;

    if (!this.#isPrepared) {
      this.#isPrepared = this.#isRaised(observation);
      const isSwingingLow = Math.abs(observation.velocity.swing) > 6 && observation.clearance < 0.3;
      if (isSwingingLow && !this.#isSwingingLow) mistakes.push('lowSwing');
      this.#isSwingingLow = isSwingingLow;
      return mistakes;
    }
    if (this.#watchForPerson(observation, mistakes)) return mistakes;
    this.#trackStop(observation, target, mistakes);
    return mistakes;
  }

  #isRaised({ pose, clearance }: Observation): boolean {
    const { prepare } = this.#definition;
    if (!prepare) return true;
    return 'boom' in prepare ? pose.boom >= prepare.boom : clearance >= prepare.clearance;
  }

  #trackStop(observation: Observation, target: StopTarget, mistakes: Mistake[]): void {
    const error = readMeasure(observation, this.#definition.measure) - target.value;
    const isInside = Math.abs(error) <= target.tolerance;
    if (!this.#isArmed) {
      this.#isArmed = Math.abs(error) > target.tolerance * 2;
      return;
    }
    this.#approach ??= error > 0 ? -1 : 1;
    if (!this.#isSpoiled && error * this.#approach > target.tolerance) {
      this.#isSpoiled = true;
      mistakes.push('late');
    }
    const isStill = measureSpeed(observation, this.#definition.measure) < STILL;
    this.#heldFor = isInside && isStill ? this.#heldFor + TICK : 0;
    if (this.#heldFor >= target.hold) this.#finishStop(target, Math.abs(error));
  }

  #finishStop(target: StopTarget, error: number): void {
    this.#queue.shift();
    if (this.#isSpoiled) {
      this.#accuracy.add(0);
      this.#queue.push(target);
    } else {
      this.#accuracy.add(1 - (0.6 * error) / target.tolerance);
      this.#done += 1;
    }
    this.#restartApproach();
    this.#isArmed = false;
  }

  #restartApproach(): void {
    this.#isSpoiled = false;
    this.#approach = null;
    this.#heldFor = 0;
    this.#swung = 0;
  }

  /** Sends someone into the swing area now and then. Returns true while the arm has to stand still. */
  #watchForPerson(observation: Observation, mistakes: Mistake[]): boolean {
    const speed = observation.velocity.swing;
    this.#swung += Math.abs(speed) * TICK;
    const isDue =
      this.#walkersLeft > 0 && this.#done >= (this.#definition.walkers ?? 0) - this.#walkersLeft + 1;
    if (!this.#walker && isDue && this.#swung > SWING_BEFORE_WALKER) {
      const swing = clamp(observation.pose.swing + Math.sign(speed) * 35, -85, 85);
      this.#walker = { at: groundPoint(WALKER_DISTANCE, swing), seconds: 0, stillFor: 0, isReported: false };
      this.#walkersLeft -= 1;
    }
    const walker = this.#walker;
    if (!walker) return false;

    walker.seconds += TICK;
    const isStill = Math.abs(speed) < STILL;
    walker.stillFor = isStill ? walker.stillFor + TICK : 0;
    if (!isStill && walker.seconds > WALKER_SECONDS_TO_STOP && !walker.isReported) {
      walker.isReported = true;
      mistakes.push('personInDanger');
    }
    if (walker.stillFor > WALKER_SECONDS_TO_LEAVE) {
      this.#walker = null;
      this.#restartApproach();
    }
    return true;
  }
}
