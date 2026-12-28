import { toRadians } from '#shared/math.ts';
import { NO_COMMANDS } from '../controls/movements.ts';
import { CyclesExercise, FillExercise } from '../exercises/buckets.ts';
import { CarryWaterExercise } from '../exercises/carry-water.ts';
import type { Exercise } from '../exercises/exercise.ts';
import { JobExercise } from '../exercises/job.ts';
import { PathsExercise, SWING_PATH_REACH } from '../exercises/paths.ts';
import { StopsExercise } from '../exercises/stops.ts';
import { TouchesExercise } from '../exercises/touches.ts';
import { TrenchExercise } from '../exercises/trench.ts';
import { surfaceUnder } from '../worksite/resistance.ts';
import { diggingExpert, parkingExpert } from './digging-expert.ts';
import { bucketFor, type Expert, smoothly, steer, steerTeeth } from './steering.ts';

const USUAL_RATE = 2.5;
const GENTLE_RATE = 0.4;

const stopsExpert =
  (exercise: StopsExercise): Expert =>
  (observation) => {
    const { target, measure } = exercise;
    const { pose } = observation;
    if (!target || exercise.isPersonInArea) return NO_COMMANDS;
    if (!exercise.isPrepared) return steer(observation, { boom: pose.boom + 10 }, 0.5);
    const value = exercise.isArmed ? target.value : target.value - 3 * target.tolerance;
    if (measure === 'attackAngle') return steer(observation, { bucket: bucketFor(observation, value) }, 0.6);
    return steer(observation, { [measure]: value }, 0.6);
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
      return steer(observation, { boom: pose.boom + 10 }, 0.5);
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
  if (exercise instanceof StopsExercise) return smoothly(stopsExpert(exercise), USUAL_RATE);
  if (exercise instanceof CarryWaterExercise) return smoothly(carryWaterExpert(exercise), GENTLE_RATE);
  if (exercise instanceof PathsExercise) return smoothly(pathsExpert(exercise), USUAL_RATE);
  if (exercise instanceof TouchesExercise) return smoothly(touchesExpert(exercise), USUAL_RATE);
  if (exercise instanceof FillExercise || exercise instanceof CyclesExercise) {
    return smoothly(diggingExpert(exercise.definition), USUAL_RATE);
  }
  if (exercise instanceof TrenchExercise) return smoothly(diggingExpert(exercise.definition), USUAL_RATE);
  if (exercise instanceof JobExercise) return smoothly(jobExpert(exercise), USUAL_RATE);
  return () => NO_COMMANDS;
};
