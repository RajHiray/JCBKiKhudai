import type { MachineFunction } from '../controls/movements.ts';

export interface JointSpec {
  /** Travel limits in degrees. */
  readonly min: number;
  readonly max: number;
  /** Full-stick speed in degrees per second. */
  readonly speed: number;
  /** Degrees per second gained or lost each second. Lower values take longer to stop. */
  readonly acceleration: number;
}

/**
 * A backhoe close to a JCB 3CX in size (metres and degrees).
 *
 * Published figures used: digging depth of about 4.24 m, bucket rotation of 185 degrees, full boom raise in
 * 2.63 s and full swing in about 5 s. The remaining values are estimates chosen to match those figures, so
 * replace them once the real machine's data is known.
 */
export const MACHINE = {
  boomPivot: { reach: 0.3, height: 0.8 },
  boomLength: 2.9,
  dipperLength: 1.75,
  bucket: {
    /** Hinge pin to the tip of the teeth. */
    radius: 0.95,
    width: 0.6,
    /** Loose soil in cubic metres when level full. */
    capacity: 0.14,
  },
  joints: {
    boom: { min: -55, max: 75, speed: 49, acceleration: 140 },
    dipper: { min: 28, max: 155, speed: 42, acceleration: 140 },
    bucket: { min: -45, max: 140, speed: 71, acceleration: 280 },
    swing: { min: -90, max: 90, speed: 36, acceleration: 52 },
  } satisfies Record<MachineFunction, JointSpec>,
} as const;
