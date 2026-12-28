import { progressBetween } from '#shared/math.ts';
import { groundPoint } from '../machine/geometry.ts';
import type { Observation } from '../worksite/observation.ts';
import { Bucketful, type DigLane, distanceFromLane, type PileSpot } from './digging.ts';
import {
  type Exercise,
  type ExerciseStatus,
  type Marker,
  type Mistake,
  type Progress,
  RunningAverage,
  type Task,
} from './exercise.ts';

interface BucketsDefinition {
  readonly lane: DigLane;
  readonly pile: PileSpot;
  readonly buckets: number;
  /** Least share of a full bucket that counts. */
  readonly minFill: number;
}

export interface FillDefinition extends BucketsDefinition {
  readonly kind: 'fill';
  /** Depth of soil to take off in one go, in metres. */
  readonly layer: { readonly min: number; readonly max: number };
}

export interface CyclesDefinition extends BucketsDefinition {
  readonly kind: 'cycles';
  /** Soil must land at least this far from the edge of the lane. */
  readonly setback: number;
}

/** Share of a bucket that may drop beside the lane before it counts as dumping too close. */
const NEAR_EDGE_LIMIT = 0.02;

abstract class BucketsExercise<Definition extends BucketsDefinition> implements Exercise {
  readonly procedure = null;
  readonly definition: Definition;
  protected readonly bucketful = new Bucketful();
  protected readonly fills = new RunningAverage();
  protected readonly quality = new RunningAverage();
  protected done = 0;

  constructor(definition: Definition) {
    this.definition = definition;
  }

  abstract readonly status: ExerciseStatus;
  abstract readonly task: Task;
  abstract update(observation: Observation): readonly Mistake[];

  gaugeFor(): null {
    return null;
  }

  get progress(): Progress {
    return { done: this.done, total: this.definition.buckets, unit: 'count' };
  }

  get accuracy(): number {
    return this.quality.value;
  }

  get digging(): number {
    return progressBetween(this.definition.minFill - 0.3, 1, this.fills.value);
  }

  get markers(): readonly Marker[] {
    const { lane, pile } = this.definition;
    return [
      { kind: 'trench', ...lane },
      { kind: 'pile', at: groundPoint(pile.reach, pile.swing), radius: pile.radius },
    ];
  }
}

/** Fill the bucket with an even layer of soil. */
export class FillExercise extends BucketsExercise<FillDefinition> {
  get status(): ExerciseStatus {
    return this.done >= this.definition.buckets ? 'passed' : 'running';
  }

  get task(): Task {
    return { key: this.bucketful.isCarrying ? 'emptyBucket' : 'fillBucket' };
  }

  update(observation: Observation): readonly Mistake[] {
    if (this.bucketful.update(observation) !== 'lifted') return [];
    const { layer, minFill } = this.definition;
    const { thickness } = observation.layer;
    const mistakes: Mistake[] = [];
    if (thickness > layer.max) mistakes.push('tooDeep');
    if (thickness < layer.min) mistakes.push('tooShallow');
    if (this.bucketful.fill < minFill) mistakes.push('underfilled');

    this.fills.add(this.bucketful.fill);
    this.quality.add(mistakes.length === 0 ? 1 : 0);
    if (mistakes.length === 0) this.done += 1;
    return mistakes;
  }
}

/** Dig, swing, dump and return, again and again. */
export class CyclesExercise extends BucketsExercise<CyclesDefinition> {
  #nearEdge = 0;

  get status(): ExerciseStatus {
    if (this.done < this.definition.buckets) return 'running';
    return this.fills.value >= this.definition.minFill ? 'passed' : 'failed';
  }

  get task(): Task {
    return { key: this.bucketful.isCarrying ? 'dumpOnPile' : 'digInLane' };
  }

  update(observation: Observation): readonly Mistake[] {
    const { lane, setback, buckets, minFill } = this.definition;
    const { spill } = observation;
    if (spill) {
      const distance = distanceFromLane(spill.at, lane);
      // Soil may fall back into the lane while digging, but once it is carried it has to leave the lane.
      const isAllowedInLane = distance === 0 && !this.bucketful.isCarrying;
      if (distance < setback && !isAllowedInLane) this.#nearEdge += spill.volume;
    }
    const moment = this.bucketful.update(observation);
    if (moment === 'lifted') this.fills.add(this.bucketful.fill);
    if (moment !== 'emptied') return [];

    const isTooClose = this.#nearEdge > NEAR_EDGE_LIMIT;
    this.#nearEdge = 0;
    this.quality.add(isTooClose ? 0 : 1);
    if (isTooClose) return ['nearEdge'];
    this.done += 1;
    return this.done === buckets && this.fills.value < minFill ? ['underfilled'] : [];
  }
}
