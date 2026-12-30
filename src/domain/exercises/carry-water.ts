import { groundPoint } from '../machine/geometry.ts';
import type { Observation } from '../worksite/observation.ts';
import { WaterBucket } from '../worksite/water.ts';
import type { Exercise, ExerciseStatus, Gauge, Marker, Mistake, Progress, Task } from './exercise.ts';

export interface CarryWaterDefinition {
  readonly kind: 'carryWater';
  /** Swing angles to pick up from and carry to. */
  readonly from: number;
  readonly to: number;
  readonly reach: number;
  readonly fence: { readonly swing: number; readonly height: number };
  /** Largest share of the water that may be lost. */
  readonly maxSpill: number;
}

export type CarryPhase = 'lift' | 'cross' | 'lower' | 'done';

const SPOT_RADIUS = 0.5;
const SPOT_SWING = 6;
const TILT_RANGE = 30;
const SAFE_TILT = 12;

/** Carry a full bucket of water over a low fence and set it down without spilling. */
export class CarryWaterExercise implements Exercise {
  readonly digging = null;
  readonly procedure = null;
  readonly definition: CarryWaterDefinition;
  readonly #water = new WaterBucket();
  #phase: CarryPhase = 'lift';
  #lastSwing: number;
  #isTouching = true;
  #hasOverspilled = false;

  constructor(definition: CarryWaterDefinition) {
    this.definition = definition;
    this.#lastSwing = definition.from;
  }

  get phase(): CarryPhase {
    return this.#phase;
  }

  get waterLeft(): number {
    return this.#water.level;
  }

  get status(): ExerciseStatus {
    if (this.#hasOverspilled) return 'failed';
    return this.#phase === 'done' ? 'passed' : 'running';
  }

  get progress(): Progress {
    const done = { lift: 0, cross: 1, lower: 2, done: 3 }[this.#phase];
    return { done, total: 3, unit: 'count' };
  }

  /** 1 when nothing was spilled and 0 at the limit. */
  get accuracy(): number {
    return Math.max(0, 1 - (1 - this.#water.level) / this.definition.maxSpill);
  }

  get task(): Task {
    const phase = this.#phase === 'done' ? 'lower' : this.#phase;
    return { key: `water.${phase}`, values: { water: Math.round(this.#water.level * 100) } };
  }

  get markers(): readonly Marker[] {
    const { from, to, reach, fence } = this.definition;
    const isStart = this.#phase === 'lift';
    return [
      { kind: 'fence', ...fence },
      { kind: 'spot', at: groundPoint(reach, from), radius: SPOT_RADIUS, isActive: isStart },
      { kind: 'spot', at: groundPoint(reach, to), radius: SPOT_RADIUS, isActive: !isStart },
    ];
  }

  gaugeFor(): Gauge {
    const value = Math.min(TILT_RANGE, this.#water.tilt);
    return { key: 'waterTilt', value, min: 0, max: TILT_RANGE, from: 0, to: SAFE_TILT };
  }

  update(observation: Observation): readonly Mistake[] {
    const mistakes: Mistake[] = [];
    const { fence, to, maxSpill } = this.definition;
    const { swing } = observation.pose;
    this.#water.update(observation);

    const isTouching = observation.contact !== 'none';
    const isAtTarget = Math.abs(swing - to) <= SPOT_SWING;
    if (isTouching && !this.#isTouching && this.#phase !== 'lift' && !isAtTarget)
      mistakes.push('touchedGround');
    this.#isTouching = isTouching;

    const crossedFence = (this.#lastSwing - fence.swing) * (swing - fence.swing) < 0;
    if (crossedFence && observation.clearance < fence.height) mistakes.push('lowSwing');
    this.#lastSwing = swing;

    if (this.#phase === 'lift' && observation.clearance > fence.height) this.#phase = 'cross';
    if (this.#phase === 'cross' && isAtTarget) this.#phase = 'lower';
    if (this.#phase === 'lower' && isTouching && isAtTarget) this.#phase = 'done';

    if (!this.#hasOverspilled && 1 - this.#water.level > maxSpill) {
      this.#hasOverspilled = true;
      mistakes.push('spilledWater');
    }
    return mistakes;
  }
}
