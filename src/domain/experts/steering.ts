import { approach, clamp } from '#shared/math.ts';
import {
  type Commands,
  MACHINE_FUNCTIONS,
  type MachineFunction,
  NO_COMMANDS,
} from '../controls/movements.ts';
import { type ArmPose, poseForTeeth, type ToothTarget } from '../machine/geometry.ts';
import { MACHINE } from '../machine/spec.ts';
import { type Observation, TICK } from '../worksite/observation.ts';

/** Decides what a practised operator would do now. */
export type Expert = (observation: Observation) => Commands;

const CLOSE_ENOUGH = 0.15;
/** Stops this many degrees before the end of a joint's travel, so it never arrives at speed. */
const END_MARGIN = 0.5;
const GAIN = 5;

/** Moves the arm toward a pose with all joints arriving together. `pace` limits the speed, 0..1. */
export const steer = (observation: Observation, target: Partial<ArmPose>, pace: number): Commands => {
  const wanted: Record<MachineFunction, number> = { ...NO_COMMANDS };
  let fastest = 0;
  for (const joint of MACHINE_FUNCTIONS) {
    const { speed, acceleration, min, max } = MACHINE.joints[joint];
    const goal = clamp(target[joint] ?? observation.pose[joint], min + END_MARGIN, max - END_MARGIN);
    const error = goal - observation.pose[joint];
    if (Math.abs(error) < CLOSE_ENOUGH) continue;
    const braking = Math.sqrt(acceleration * observation.speedScale * Math.abs(error));
    const top = speed * observation.speedScale;
    wanted[joint] = (Math.sign(error) * Math.min(Math.abs(error) * GAIN, braking)) / top;
    fastest = Math.max(fastest, Math.abs(wanted[joint]));
  }
  if (fastest > pace) {
    for (const joint of MACHINE_FUNCTIONS) wanted[joint] *= pace / fastest;
  }
  return wanted;
};

/** Bucket joint angle that gives the teeth an attack angle at the current arm position. */
export const bucketFor = ({ pose, geometry }: Observation, attackAngle: number): number =>
  pose.bucket + geometry.attackAngle - attackAngle;

const ANGLE_TRIES = [0, -8, 8, -16, 16, -24, 24, -32, 32];

/** Pose for the teeth, changing the attack angle as little as possible when the arm cannot reach. */
export const nearestPose = (target: ToothTarget): ArmPose | null => {
  for (const change of ANGLE_TRIES) {
    const pose = poseForTeeth({ ...target, attackAngle: target.attackAngle + change });
    if (pose) return pose;
  }
  return null;
};

export const steerTeeth = (observation: Observation, target: ToothTarget, pace: number): Commands => {
  const pose = nearestPose(target);
  return pose ? steer(observation, pose, pace) : NO_COMMANDS;
};

/** Eases the sticks, so the expert never jerks. `rate` is the change per second. */
export const smoothly = (expert: Expert, rate: number): Expert => {
  let held: Commands = NO_COMMANDS;
  return (observation) => {
    const wanted = expert(observation);
    const next: Record<MachineFunction, number> = { ...held };
    for (const joint of MACHINE_FUNCTIONS) next[joint] = approach(held[joint], wanted[joint], rate * TICK);
    held = next;
    return held;
  };
};
