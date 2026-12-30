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
/** Farthest move of the teeth to plan at once, in metres. Short moves keep them on a straight path, off the ground. */
const LONGEST_MOVE = 0.4;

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

/** True when the ground or the machine holds the arm. A joint pushed at the end of its travel does not count. */
export const isBlocked = ({ commands, pose, velocity }: Observation): boolean =>
  MACHINE_FUNCTIONS.every((joint) => Math.abs(velocity[joint]) < 0.5) &&
  MACHINE_FUNCTIONS.some((joint) => {
    const { min, max } = MACHINE.joints[joint];
    const hasRoom = commands[joint] > 0 ? pose[joint] < max : pose[joint] > min;
    return Math.abs(commands[joint]) > 0.05 && hasRoom;
  });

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
  const { reach } = observation.geometry.teeth;
  const move = clamp(target.reach - reach, -LONGEST_MOVE, LONGEST_MOVE);
  const pose = nearestPose({ ...target, reach: reach + move });
  return pose ? steer(observation, pose, pace) : NO_COMMANDS;
};

/** How to get a held arm moving, in the order to try: lift it, move away from the machine, fold the bucket. */
const WAYS_OUT = ['boom', 'dipper', 'bucket'] as const;
const HELD_SECONDS = 0.25;
const FREEING_SECONDS = 0.75;
/** Held again this soon means the last try did not help. */
const AGAIN_SECONDS = 1;

/** Helps out a learner who has pushed the arm against the ground or the machine. */
export const freeing = (expert: Expert): Expert => {
  let attempt = 0;
  let heldFor = 0;
  let until = Number.NEGATIVE_INFINITY;
  return (observation) => {
    const { time, pose } = observation;
    const wanted = expert(observation);
    heldFor = isBlocked(observation) ? heldFor + TICK : 0;
    if (heldFor > HELD_SECONDS) {
      attempt = time > until + AGAIN_SECONDS ? 0 : attempt + 1;
      heldFor = 0;
      until = time + FREEING_SECONDS;
    }
    if (time > until) return wanted;
    const joint = WAYS_OUT[attempt % WAYS_OUT.length] ?? 'boom';
    return steer(observation, { [joint]: pose[joint] + 10 }, 0.5);
  };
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
