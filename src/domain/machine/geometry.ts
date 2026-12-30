import { acosDeg, atan2Deg, cosDeg, sinDeg, wrapDegrees } from '#shared/math.ts';
import { MACHINE_FUNCTIONS, type MachineFunction } from '../controls/movements.ts';
import { MACHINE } from './spec.ts';

/**
 * Joint angles in degrees.
 * - boom: above horizontal
 * - dipper: inside angle between boom and dipper, larger is further out
 * - bucket: turn from the dipper's own line, larger is more curled
 * - swing: from straight behind the machine, larger is further to the operator's right
 */
export type ArmPose = Readonly<Record<MachineFunction, number>>;

/** A point in the arm's own vertical plane. `reach` is measured from the swing post. */
export interface PlanePoint {
  readonly reach: number;
  readonly height: number;
}

/** `x` is to the operator's right, `y` is up and negative `z` is away from the machine. */
export interface WorldPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export type GroundPoint = Pick<WorldPoint, 'x' | 'z'>;

export interface ArmGeometry {
  readonly elbow: PlanePoint;
  /** Hinge between dipper and bucket. */
  readonly wrist: PlanePoint;
  readonly teeth: PlanePoint;
  readonly heel: PlanePoint;
  readonly back: PlanePoint;
  /** Direction the dipper points in, in degrees above horizontal. */
  readonly dipperDirection: number;
  /** Direction from the hinge to the teeth, in degrees above horizontal. */
  readonly bucketDirection: number;
  /** How steeply the teeth point into the ground. 0 is flat, 90 is straight down, negative is curled up. */
  readonly attackAngle: number;
  /** How far the bucket opening is from facing straight up. 0 holds a full load. */
  readonly mouthTilt: number;
}

/**
 * Bucket side view. `along` runs from the hinge to the teeth and `out` points away from the opening.
 * The floor between heel and teeth sits at 45 degrees to the hinge-to-teeth line.
 */
export const BUCKET_PROFILE = {
  teeth: { along: MACHINE.bucket.radius, out: 0 },
  heel: { along: 0.57, out: 0.38 },
  back: { along: 0.2, out: 0.38 },
} as const;

const FLOOR_ANGLE = 45;

const offset = (from: PlanePoint, direction: number, distance: number): PlanePoint => ({
  reach: from.reach + cosDeg(direction) * distance,
  height: from.height + sinDeg(direction) * distance,
});

export const armGeometry = (pose: ArmPose): ArmGeometry => {
  const elbow = offset(MACHINE.boomPivot, pose.boom, MACHINE.boomLength);
  const dipperDirection = pose.boom + pose.dipper - 180;
  const wrist = offset(elbow, dipperDirection, MACHINE.dipperLength);
  const bucketDirection = dipperDirection - pose.bucket;
  const onBucket = ({ along, out }: { along: number; out: number }): PlanePoint =>
    offset(offset(wrist, bucketDirection, along), bucketDirection + 90, out);
  return {
    elbow,
    wrist,
    teeth: onBucket(BUCKET_PROFILE.teeth),
    heel: onBucket(BUCKET_PROFILE.heel),
    back: onBucket(BUCKET_PROFILE.back),
    dipperDirection,
    bucketDirection,
    attackAngle: wrapDegrees(180 + bucketDirection - FLOOR_ANGLE),
    mouthTilt: wrapDegrees(bucketDirection + 180),
  };
};

/** Ground position at a distance from the swing post. `sideways` is to the right of the arm's plane. */
export const groundPoint = (reach: number, swing: number, sideways = 0): GroundPoint => ({
  x: reach * sinDeg(swing) + sideways * cosDeg(swing),
  z: -reach * cosDeg(swing) + sideways * sinDeg(swing),
});

export const worldPoint = (point: PlanePoint, swing: number): WorldPoint => ({
  ...groundPoint(point.reach, swing),
  y: point.height,
});

export interface ToothTarget extends PlanePoint {
  readonly attackAngle: number;
  readonly swing: number;
}

const isWithinLimits = (pose: ArmPose): boolean =>
  MACHINE_FUNCTIONS.every(
    (joint) => pose[joint] >= MACHINE.joints[joint].min && pose[joint] <= MACHINE.joints[joint].max,
  );

/** Joint angles that put the teeth on a target, or null when the arm cannot get there. */
export const poseForTeeth = (target: ToothTarget): ArmPose | null => {
  const bucketDirection = target.attackAngle - 180 + FLOOR_ANGLE;
  const wrist = offset(target, bucketDirection + 180, MACHINE.bucket.radius);
  const across = wrist.reach - MACHINE.boomPivot.reach;
  const up = wrist.height - MACHINE.boomPivot.height;
  const distance = Math.hypot(across, up);
  const { boomLength, dipperLength } = MACHINE;
  if (distance > boomLength + dipperLength || distance < boomLength - dipperLength) return null;

  const squares = boomLength ** 2 + dipperLength ** 2;
  const dipper = acosDeg((squares - distance ** 2) / (2 * boomLength * dipperLength));
  const lift = acosDeg((boomLength ** 2 + distance ** 2 - dipperLength ** 2) / (2 * boomLength * distance));
  const boom = atan2Deg(up, across) + lift;
  const bucket = wrapDegrees(boom + dipper - 180 - bucketDirection);
  const pose = { boom, dipper, bucket, swing: target.swing };
  return isWithinLimits(pose) ? pose : null;
};
