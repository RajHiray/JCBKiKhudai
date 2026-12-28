import { groundPoint } from '../machine/geometry.ts';
import { isMoving, type Observation, TICK } from '../worksite/observation.ts';
import {
  angleGauge,
  type Exercise,
  type ExerciseStatus,
  type Gauge,
  type Marker,
  type Mistake,
  type Progress,
  RunningAverage,
  type Task,
} from './exercise.ts';

export interface TouchSpot {
  readonly reach: number;
  readonly swing: number;
}

export interface TouchesDefinition {
  readonly kind: 'touches';
  readonly spots: readonly TouchSpot[];
  /** Furthest from the spot's centre that still counts, in metres. */
  readonly within: number;
  /** Bucket angle the teeth must have when they land. */
  readonly attack?: { readonly value: number; readonly tolerance: number };
  /** Range the boom should stay in while working. */
  readonly boomZone?: { readonly min: number; readonly max: number; readonly share: number };
  /** A bad touch starts the count again. */
  readonly isStreak: boolean;
}

/** The bucket has to be lifted this high before the next touch counts. */
const LIFT = 0.25;
const LOW_BOOM_SECONDS = 1;

/** Land the teeth on marked spots. */
export class TouchesExercise implements Exercise {
  readonly digging = null;
  readonly procedure = null;
  readonly definition: TouchesDefinition;
  readonly #accuracy = new RunningAverage();
  readonly #zoneTime = new RunningAverage();
  #done = 0;
  #isLifted = false;
  #lowBoomFor = 0;
  #status: ExerciseStatus = 'running';

  constructor(definition: TouchesDefinition) {
    this.definition = definition;
  }

  get spot(): TouchSpot {
    const { spots } = this.definition;
    return spots[Math.min(this.#done, spots.length - 1)] as TouchSpot;
  }

  get isLifted(): boolean {
    return this.#isLifted;
  }

  get status(): ExerciseStatus {
    return this.#status;
  }

  get progress(): Progress {
    return { done: this.#done, total: this.definition.spots.length, unit: 'count' };
  }

  get accuracy(): number {
    return this.#accuracy.value;
  }

  get task(): Task {
    if (!this.#isLifted) return { key: 'liftToContinue' };
    return { key: this.definition.attack ? 'touchMark' : 'touchFlag' };
  }

  get markers(): readonly Marker[] {
    const { spots, within, boomZone } = this.definition;
    const markers: Marker[] = spots.map(({ reach, swing }, index) => ({
      kind: 'spot',
      at: groundPoint(reach, swing),
      radius: within,
      isActive: index === this.#done,
    }));
    if (boomZone) markers.push({ kind: 'zone', measure: 'boom', from: boomZone.min, to: boomZone.max });
    return markers;
  }

  gaugeFor(observation: Observation): Gauge | null {
    const { attack, boomZone } = this.definition;
    if (attack) {
      const { value, tolerance } = attack;
      return angleGauge(observation, 'attackAngle', { min: value - tolerance, max: value + tolerance });
    }
    return boomZone ? angleGauge(observation, 'boom', boomZone) : null;
  }

  update(observation: Observation): readonly Mistake[] {
    if (this.#status !== 'running') return [];
    const mistakes = this.#checkBoom(observation);

    if (!this.#isLifted) {
      this.#isLifted = observation.clearance >= LIFT;
    } else if (observation.contact !== 'none') {
      this.#isLifted = false;
      mistakes.push(...this.#judgeTouch(observation));
    }
    if (this.#done >= this.definition.spots.length) this.#finish(mistakes);
    return mistakes;
  }

  #judgeTouch({ contact, geometry, teeth }: Observation): Mistake[] {
    const { attack, within, isStreak } = this.definition;
    const target = groundPoint(this.spot.reach, this.spot.swing);
    const miss = Math.hypot(teeth.x - target.x, teeth.z - target.z);
    const mistakes: Mistake[] = [];
    if (contact === 'back') mistakes.push('flatBottom');
    else if (attack && Math.abs(geometry.attackAngle - attack.value) > attack.tolerance)
      mistakes.push('wrongAngle');
    if (miss > within) mistakes.push('offMark');

    if (mistakes.length === 0) {
      this.#done += 1;
      this.#accuracy.add(1 - (0.6 * miss) / within);
    } else {
      this.#accuracy.add(0);
      if (isStreak) this.#done = 0;
    }
    return mistakes;
  }

  /** Tracks how long the boom stays in its zone while the arm is working. */
  #checkBoom(observation: Observation): Mistake[] {
    const { boomZone } = this.definition;
    if (!boomZone || !isMoving(observation)) return [];
    const { boom } = observation.pose;
    this.#zoneTime.add(boom >= boomZone.min && boom <= boomZone.max ? 1 : 0);
    const wasLow = this.#lowBoomFor;
    this.#lowBoomFor = boom < boomZone.min ? this.#lowBoomFor + TICK : 0;
    return wasLow < LOW_BOOM_SECONDS && this.#lowBoomFor >= LOW_BOOM_SECONDS ? ['lowBoom'] : [];
  }

  #finish(mistakes: Mistake[]): void {
    const { boomZone } = this.definition;
    const isBoomFine = !boomZone || this.#zoneTime.value >= boomZone.share;
    if (!isBoomFine) mistakes.push('lowBoom');
    this.#status = isBoomFine ? 'passed' : 'failed';
  }
}
