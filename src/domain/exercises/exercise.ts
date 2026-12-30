import { clamp } from '#shared/math.ts';
import type { GroundPoint, WorldPoint } from '../machine/geometry.ts';
import { MACHINE } from '../machine/spec.ts';
import type { Observation } from '../worksite/observation.ts';
import type { MachinePart, Procedure, ProcedureKind } from './procedure.ts';

export const SERIOUS_MISTAKES = ['machineContact', 'personInDanger', 'undermining'] as const;

export type Mistake =
  | (typeof SERIOUS_MISTAKES)[number]
  | 'late'
  | 'touchedGround'
  | 'lowSwing'
  | 'spilledWater'
  | 'offLine'
  | 'offMark'
  | 'wrongAngle'
  | 'flatBottom'
  | 'lowBoom'
  | 'underfilled'
  | 'tooDeep'
  | 'tooShallow'
  | 'nearEdge'
  | 'outsideLane'
  | 'sideLoad'
  | 'stall'
  | 'jerk'
  | 'impact'
  | 'wrongPart'
  | 'wrongStep';

export const isSerious = (mistake: Mistake): boolean =>
  (SERIOUS_MISTAKES as readonly Mistake[]).includes(mistake);

export type ZoneMeasure = 'boom' | 'dipper' | 'swing' | 'attackAngle';

/** Names of the markers to stop at. */
export type TargetName =
  'high' | 'low' | 'far' | 'near' | 'ready' | 'holding' | 'empty' | 'left' | 'centre' | 'right';

export type PathName = 'line' | 'liftAndSwing' | 'square';

export type TaskKey =
  | 'stopForPerson'
  | 'raiseBoomFirst'
  | 'raiseBucketFirst'
  | 'moveAway'
  | `stopAt.${ZoneMeasure}`
  | `water.${'lift' | 'cross' | 'lower'}`
  | 'goToStart'
  | `follow.${PathName}`
  | 'liftToContinue'
  | 'touchMark'
  | 'touchFlag'
  | 'fillBucket'
  | 'emptyBucket'
  | 'digInLane'
  | 'dumpOnPile'
  | 'digTrench'
  | 'levelFloor'
  | 'moveSoilBack'
  | 'lowerToPark'
  | `procedure.${ProcedureKind}`
  | 'freeDig';

/** What the operator should do now. The wording lives in the text catalogue under `key`. */
export interface Task {
  readonly key: TaskKey;
  readonly values?: {
    readonly target?: TargetName;
    readonly path?: PathName;
    /** Percent of the water left. */
    readonly water?: number;
    /** Centimetres. */
    readonly depth?: number;
  };
}

export interface Progress {
  readonly done: number;
  readonly total: number;
  /** How to show it. Percent is used for work that is not counted in pieces. */
  readonly unit: 'count' | 'percent';
}

/** Things the player should see at the site. */
export type Marker =
  | { readonly kind: 'zone'; readonly measure: ZoneMeasure; readonly from: number; readonly to: number }
  | { readonly kind: 'path'; readonly points: readonly WorldPoint[]; readonly done: number }
  | { readonly kind: 'spot'; readonly at: GroundPoint; readonly radius: number; readonly isActive: boolean }
  | { readonly kind: 'pile'; readonly at: GroundPoint; readonly radius: number }
  | { readonly kind: 'trench'; readonly from: number; readonly to: number; readonly width: number }
  | { readonly kind: 'fence'; readonly swing: number; readonly height: number }
  | { readonly kind: 'person'; readonly at: GroundPoint }
  | { readonly kind: 'part'; readonly part: MachinePart };

/** A reading shown beside the view, with the range the player should aim for. */
export interface Gauge {
  readonly key: ZoneMeasure | 'waterTilt';
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly from: number;
  readonly to: number;
}

export const readMeasure = (observation: Observation, measure: ZoneMeasure): number =>
  measure === 'attackAngle' ? observation.geometry.attackAngle : observation.pose[measure];

/** Teeth angles beyond these are not worth telling apart on a gauge. */
const TEETH_ANGLES = { min: -80, max: 110 };

/** A gauge for one of the arm's angles, with the zone to aim for. */
export const angleGauge = (
  observation: Observation,
  measure: ZoneMeasure,
  zone: { readonly min: number; readonly max: number },
): Gauge => {
  const { min, max } = measure === 'attackAngle' ? TEETH_ANGLES : MACHINE.joints[measure];
  const value = clamp(readMeasure(observation, measure), min, max);
  return { key: measure, value, min, max, from: zone.min, to: zone.max };
};

export type ExerciseStatus = 'running' | 'passed' | 'failed';

export interface Exercise {
  readonly status: ExerciseStatus;
  readonly task: Task;
  readonly progress: Progress;
  readonly markers: readonly Marker[];
  /** The reading that matters most now, or null. */
  gaugeFor(observation: Observation): Gauge | null;
  /** 0..1, how close the work was to the target. */
  readonly accuracy: number;
  /** 0..1 for digging work, otherwise null. */
  readonly digging: number | null;
  /** Steps to answer on screen, or null while the arm is being used. */
  readonly procedure: Procedure | null;
  /** Handles one simulation step and returns the mistakes made in it. */
  update(observation: Observation): readonly Mistake[];
}

/** Average of samples that arrive one at a time. */
export class RunningAverage {
  #sum = 0;
  #weight = 0;

  add(value: number, weight = 1): void {
    this.#sum += value * weight;
    this.#weight += weight;
  }

  get value(): number {
    return this.#weight === 0 ? 0 : this.#sum / this.#weight;
  }
}
