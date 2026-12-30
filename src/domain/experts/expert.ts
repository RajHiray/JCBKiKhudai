import { toRadians } from '#shared/math.ts';
import { type Commands, MACHINE_FUNCTIONS, NO_COMMANDS } from '../controls/movements.ts';
import { CyclesExercise, FillExercise } from '../exercises/buckets.ts';
import { CarryWaterExercise } from '../exercises/carry-water.ts';
import type { Exercise } from '../exercises/exercise.ts';
import { JobExercise } from '../exercises/job.ts';
import { PathsExercise, SWING_PATH_REACH } from '../exercises/paths.ts';
import { StopsExercise } from '../exercises/stops.ts';
import { TouchesExercise } from '../exercises/touches.ts';
import { TrenchExercise } from '../exercises/trench.ts';
import type { ArmPose } from '../machine/geometry.ts';
import type { Observation } from '../worksite/observation.ts';
import { surfaceUnder } from '../worksite/resistance.ts';
import { diggingExpert, parkingExpert } from './digging-expert.ts';
import { bucketFor, type Expert, freeing, smoothly, steer, steerTeeth } from './steering.ts';

const USUAL_RATE = 2.5;
const GENTLE_RATE = 0.4;

/** Where the boom belongs, above its start, in a stage that begins by raising it. In degrees. */
const RAISED = 16;
/** Parts of the arm that a stage does not use may move this many degrees before they are brought back... */
const DRIFT = 12;
/** ...to within this many degrees. */
const TIDY = 2;
/** After touching the ground, the bucket is lifted this many metres before other parts move. */
const WELL_CLEAR = 0.4;

const lift = (observation: Observation): Commands =>
  steer(observation, { boom: observation.pose.boom + 10 }, 0.5);

const stopsExpert = (exercise: StopsExercise): Expert => {
  const { measure } = exercise;
  const used = measure === 'attackAngle' ? 'bucket' : measure;
  const unused = MACHINE_FUNCTIONS.filter((joint) => joint !== used);
  const startsByRaising = !exercise.isPrepared;
  let home: ArmPose | null = null;
  let isLifting = false;
  let isTidying = false;

  /** A learner can move any part, so the others go back to where the markers are safe to reach. */
  const tidyUp = (observation: Observation, usual: ArmPose): Commands | null => {
    const { pose, contact, clearance } = observation;
    const boom = startsByRaising ? Math.max(usual.boom, pose.boom) : usual.boom;
    const target = { ...usual, boom, [used]: pose[used] };
    const drift = Math.max(...unused.map((joint) => Math.abs(pose[joint] - target[joint])));
    isLifting = contact !== 'none' || (isLifting && clearance < WELL_CLEAR);
    isTidying = isLifting || drift > (isTidying ? TIDY : DRIFT);
    if (!isTidying) return null;
    return isLifting ? lift(observation) : steer(observation, target, 0.5);
  };

  return (observation) => {
    const { target } = exercise;
    const { pose } = observation;
    home ??= { ...pose, boom: pose.boom + (startsByRaising ? RAISED : 0) };
    if (!target || exercise.isPersonInArea) return NO_COMMANDS;
    if (!exercise.isPrepared) return lift(observation);
    const tidying = tidyUp(observation, home);
    if (tidying) return tidying;
    const value = exercise.isArmed ? target.value : exercise.wayOutOf(target);
    if (measure === 'attackAngle') return steer(observation, { bucket: bucketFor(observation, value) }, 0.6);
    return steer(observation, { [measure]: value }, 0.6);
  };
};

const carryWaterExpert =
  (exercise: CarryWaterExercise): Expert =>
  (observation) => {
    const { pose, geometry } = observation;
    const level = { bucket: pose.bucket + geometry.mouthTilt };
    const { to } = exercise.definition;
    if (exercise.phase === 'lift') return steer(observation, { ...level, boom: pose.boom + 10 }, 0.2);
    const isOver = Math.abs(pose.swing - to) < 1.5;
    if (!isOver) return steer(observation, { ...level, swing: to }, 0.3);
    return steer(observation, { ...level, boom: pose.boom - 10 }, 0.15);
  };

const PATH_ANGLE = 30;

const pathsExpert =
  (exercise: PathsExercise): Expert =>
  (observation) => {
    const aim = exercise.aimPoint(0.1);
    if (!aim) return NO_COMMANDS;
    if (!exercise.isFollowing && observation.contact !== 'none') return lift(observation);
    const pace = exercise.isFollowing ? 0.4 : 0.6;
    if (exercise.current?.plane === 'arm') {
      return steerTeeth(observation, { ...aim, attackAngle: PATH_ANGLE, swing: 0 }, pace);
    }
    const { geometry, pose } = observation;
    const swing = aim.reach / toRadians(SWING_PATH_REACH);
    if (!exercise.isFollowing) {
      const start = { reach: SWING_PATH_REACH, height: aim.height, attackAngle: PATH_ANGLE, swing };
      return steerTeeth(observation, start, pace);
    }
    const metresPerDegree = toRadians(geometry.teeth.reach);
    const boom = pose.boom + (aim.height - geometry.teeth.height) / metresPerDegree;
    return steer(observation, { swing, boom }, pace);
  };

const HOVER = 0.45;
const FLAG_ANGLE = 50;

const touchesExpert = (exercise: TouchesExercise): Expert => {
  let isLowering = false;
  return (observation) => {
    const { pose, geometry, soil } = observation;
    const { reach, swing } = exercise.spot;
    const attackAngle = exercise.definition.attack?.value ?? FLAG_ANGLE;
    if (!exercise.isLifted) {
      isLowering = false;
      return lift(observation);
    }
    const isOver =
      Math.abs(geometry.teeth.reach - reach) < 0.03 &&
      Math.abs(pose.swing - swing) < 0.4 &&
      Math.abs(geometry.attackAngle - attackAngle) < 3;
    isLowering ||= isOver;
    const ground = surfaceUnder(soil, reach, swing);
    const height = isLowering ? ground - 0.05 : ground + HOVER;
    return steerTeeth(observation, { reach, height, attackAngle, swing }, isLowering ? 0.25 : 0.7);
  };
};

const jobExpert = (exercise: JobExercise): Expert => {
  const { definition } = exercise.trench;
  const dig = diggingExpert(definition);
  const park = parkingExpert(definition);
  return (observation) => {
    if (exercise.phase === 'trench') return dig(observation);
    return exercise.phase === 'lowerBucket' ? park(observation) : NO_COMMANDS;
  };
};

/** An operator who knows how to do the given exercise. */
export const expertFor = (exercise: Exercise): Expert => {
  if (exercise instanceof StopsExercise) return smoothly(freeing(stopsExpert(exercise)), USUAL_RATE);
  if (exercise instanceof CarryWaterExercise) return smoothly(carryWaterExpert(exercise), GENTLE_RATE);
  if (exercise instanceof PathsExercise) return smoothly(freeing(pathsExpert(exercise)), USUAL_RATE);
  if (exercise instanceof TouchesExercise) return smoothly(freeing(touchesExpert(exercise)), USUAL_RATE);
  if (exercise instanceof FillExercise || exercise instanceof CyclesExercise) {
    return smoothly(diggingExpert(exercise.definition), USUAL_RATE);
  }
  if (exercise instanceof TrenchExercise) return smoothly(diggingExpert(exercise.definition), USUAL_RATE);
  if (exercise instanceof JobExercise) return smoothly(jobExpert(exercise), USUAL_RATE);
  return () => NO_COMMANDS;
};
