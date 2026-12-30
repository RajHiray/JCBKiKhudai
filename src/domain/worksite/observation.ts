import type { Commands, MachineFunction } from '../controls/movements.ts';
import type { ArmGeometry, ArmPose, GroundPoint, WorldPoint } from '../machine/geometry.ts';
import type { SoilGrid } from '../soil/soil-grid.ts';

/** Length of one simulation step in seconds. */
export const TICK = 1 / 60;

/** Which part of the bucket is on the ground. */
export type Contact = 'none' | 'teeth' | 'back';

export type SiteEvent =
  /** A stick was moved suddenly. */
  | 'jerk'
  /** The arm was stopped hard by the ground or by the end of its travel. */
  | 'impact'
  /** The soil in front of the teeth is too much to pull through. */
  | 'stall'
  /** The arm was swung while the bucket was still in the ground. */
  | 'sideLoad'
  /** The bucket hit the machine. */
  | 'machineContact'
  /** Ground was dug away next to the stabilisers. */
  | 'undermining';

export interface Layer {
  /** Typical depth of soil taken off, in metres. */
  readonly thickness: number;
  /** Loose cubic metres taken off. */
  readonly volume: number;
}

export interface Spill {
  /** Loose cubic metres. */
  readonly volume: number;
  readonly at: GroundPoint;
}

/** What the operator could see and feel after one simulation step. */
export interface Observation {
  /** Seconds since the start. */
  readonly time: number;
  /** 1 at normal speed. Practice runs slower. */
  readonly speedScale: number;
  readonly commands: Commands;
  readonly pose: ArmPose;
  /** Degrees per second. */
  readonly velocity: Readonly<Record<MachineFunction, number>>;
  readonly geometry: ArmGeometry;
  readonly teeth: WorldPoint;
  /** Height of the bucket's lowest point above the ground beneath it. */
  readonly clearance: number;
  /** How far the teeth are below the ground in front of them. */
  readonly depth: number;
  readonly contact: Contact;
  /** 1 is level full. */
  readonly load: number;
  /** Soil taken off since the bucket was last empty. */
  readonly layer: Layer;
  readonly spill: Spill | null;
  readonly events: readonly SiteEvent[];
  readonly soil: SoilGrid;
}

export const isMoving = (observation: Observation, slowest = 1): boolean =>
  Object.values(observation.velocity).some((speed) => Math.abs(speed) > slowest);
