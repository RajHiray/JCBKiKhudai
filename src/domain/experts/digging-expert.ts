import { clamp, lerp, percentile, progressBetween } from '#shared/math.ts';
import { type Commands, NO_COMMANDS } from '../controls/movements.ts';
import type { DigLane, PileSpot } from '../exercises/digging.ts';
import { type ArmPose, groundPoint } from '../machine/geometry.ts';
import { MACHINE } from '../machine/spec.ts';
import type { SoilGrid } from '../soil/soil-grid.ts';
import { type Observation, TICK } from '../worksite/observation.ts';
import { surfaceUnder } from '../worksite/resistance.ts';
import { bucketFor, type Expert, isBlocked, nearestPose, steer, steerTeeth } from './steering.ts';

export interface DigPlan {
  readonly lane: DigLane;
  readonly pile: PileSpot;
  /** Finished depth in metres. Leave out to keep taking off layers. */
  readonly depth?: number;
}

type Phase = 'position' | 'enter' | 'pull' | 'curl' | 'carry' | 'dump';

const LAYER = 0.13;
const FULL = 1.02;
const LEVEL = -45;
const OPEN = 105;
/** Bucket parts must be this far above the ground before swinging. */
const SWING_HEIGHT = 0.35;
const CLOSE = 0.05;
/** Pushing this long without moving means the soil holds the bucket. */
const HELD_SECONDS = 0.3;
/** The near end of a trench slopes, so upper layers start this much closer for each metre still to dig. */
const END_SLOPE = 0.3;

interface CutPlan {
  readonly start: number;
  readonly end: number;
  readonly height: number;
}

const surfacesAlong = (soil: SoilGrid, { from, to }: DigLane): { reach: number; height: number }[] => {
  const surfaces = [];
  for (let reach = from; reach <= to; reach += 0.1)
    surfaces.push({ reach, height: surfaceUnder(soil, reach, 0) });
  return surfaces;
};

/** Takes the next layer off, starting at the far end of what is still too high. */
const planCut = (soil: SoilGrid, { lane, depth }: DigPlan): CutPlan => {
  const surfaces = surfacesAlong(soil, lane);
  // The very highest places are loose crumbs. Measuring from those would make the layer too thin.
  const top = percentile(
    surfaces.map(({ height }) => height),
    0.8,
  );
  const height = Math.max(top - LAYER, depth === undefined ? Number.NEGATIVE_INFINITY : -depth);
  const end = depth === undefined ? lane.from : lane.from - END_SLOPE * (depth + height);
  const start = surfaces.findLast((surface) => surface.height > height + 0.04)?.reach ?? lane.to;
  return { start, end, height };
};

/** Steep teeth bite, then lie flatter as the bucket fills. Close to the machine only flat angles are possible. */
const pullAngle = (reach: number, start: number): number =>
  lerp(14, 52, progressBetween(1.4, 2.4, reach)) - 18 * progressBetween(0, 1.4, start - reach);

const lowestPoint = ({ geometry }: Observation): number =>
  Math.min(geometry.teeth.height, geometry.heel.height, geometry.back.height);

const pileTop = (soil: SoilGrid, { reach, swing }: PileSpot): number =>
  Math.max(...[-0.6, -0.3, 0, 0.3, 0.6].map((offset) => soil.heightAt(groundPoint(reach + offset, swing))));

/** Whether the arm is within so many degrees of a pose. The bucket may be at any angle. */
const isNear = ({ pose }: Observation, target: ArmPose, degrees: number): boolean =>
  (['boom', 'dipper', 'swing'] as const).every((joint) => Math.abs(pose[joint] - target[joint]) < degrees);

/** Digs layer by layer and heaps the soil on the pile. */
export const diggingExpert = (plan: DigPlan): Expert => {
  let phase: Phase = 'position';
  let cut: CutPlan | null = null;
  let heldFor = 0;

  const position = (observation: Observation, { start, height }: CutPlan): Commands => {
    const { pose, geometry, soil, contact } = observation;
    const { teeth } = geometry;
    const isAligned = Math.abs(pose.swing) < 0.4;
    const isAtStart = Math.abs(teeth.reach - start) < CLOSE;
    const isTooLowToSwing = !isAligned && lowestPoint(observation) < SWING_HEIGHT - 0.1;
    const isInTheWay = contact !== 'none' && !isAtStart;
    if (isTooLowToSwing || isInTheWay) return steer(observation, { boom: pose.boom + 8 }, 0.6);

    const hover = isAligned ? surfaceUnder(soil, start, 0) + 0.15 : SWING_HEIGHT + 0.1;
    if (isAligned && isAtStart && Math.abs(teeth.height - hover) < 0.06) phase = 'enter';
    const attackAngle = pullAngle(start, start);
    const target = { reach: start, height: Math.max(hover, height), attackAngle, swing: 0 };
    return steerTeeth(observation, target, 0.8);
  };

  const enter = (observation: Observation, { start, height }: CutPlan): Commands => {
    if (observation.geometry.teeth.height < height + 0.02) phase = 'pull';
    const target = { reach: start, height: height - 0.01, attackAngle: pullAngle(start, start), swing: 0 };
    return steerTeeth(observation, target, 0.35);
  };

  const pull = (observation: Observation, { start, end, height }: CutPlan): Commands => {
    const { teeth } = observation.geometry;
    if (observation.load >= FULL || teeth.reach <= end + 0.03) phase = 'curl';
    const reach = Math.max(end, teeth.reach - 0.14);
    return steerTeeth(observation, { reach, height, attackAngle: pullAngle(reach, start), swing: 0 }, 0.6);
  };

  const curl = (observation: Observation): Commands => {
    const isFullyCurled = observation.pose.bucket > MACHINE.joints.bucket.max - 1;
    if (observation.geometry.attackAngle < LEVEL + 15 || isFullyCurled) phase = 'carry';
    return steer(
      observation,
      { bucket: bucketFor(observation, LEVEL), boom: observation.pose.boom + 3 },
      0.8,
    );
  };

  /** Arm position over the pile, high enough to empty the bucket. */
  const overPile = ({ soil }: Observation): ArmPose | null => {
    const { reach, swing } = plan.pile;
    const height = Math.max(0.5, pileTop(soil, plan.pile) + 0.4);
    return nearestPose({ reach, swing, height, attackAngle: 60 });
  };

  const carry = (observation: Observation): Commands => {
    const target = overPile(observation);
    if (!target) return NO_COMMANDS;
    const { pose } = observation;
    if (isNear(observation, target, 3)) phase = 'dump';
    const isClear = lowestPoint(observation) > SWING_HEIGHT;
    const swing = isClear ? target.swing : pose.swing;
    const boom = isClear ? target.boom : pose.boom + 12;
    const bucket = bucketFor(observation, LEVEL);
    return steer(observation, { boom, dipper: target.dipper, bucket, swing }, 0.85);
  };

  const dump = (observation: Observation): Commands => {
    if (observation.load < 0.02) {
      phase = 'position';
      cut = null;
    }
    const target = overPile(observation);
    if (target && !isNear(observation, target, 20)) phase = 'carry';
    return steer(observation, { bucket: bucketFor(observation, OPEN) }, 0.8);
  };

  /** Follows what the bucket is really doing, so the advice still fits when a player does something else. */
  const catchUp = ({ load, clearance, spill }: Observation): void => {
    const isLoadedAndUp = load > 0.3 && clearance > SWING_HEIGHT && spill === null;
    if (isLoadedAndUp && phase !== 'dump') phase = 'carry';
    if (load < 0.02 && phase === 'carry') phase = 'position';
  };

  /** A stalled bucket is freed the way the lesson says: keep curling and raise the boom. */
  const freeFromStall = (observation: Observation): void => {
    heldFor = observation.contact !== 'none' && isBlocked(observation) ? heldFor + TICK : 0;
    if (heldFor > HELD_SECONDS) phase = 'curl';
  };

  return (observation) => {
    catchUp(observation);
    freeFromStall(observation);
    cut ??= planCut(observation.soil, plan);
    switch (phase) {
      case 'position':
        return position(observation, cut);
      case 'enter':
        return enter(observation, cut);
      case 'pull':
        return pull(observation, cut);
      case 'curl':
        return curl(observation);
      case 'carry':
        return carry(observation);
      case 'dump':
        return dump(observation);
    }
  };
};

/** Lowers the curled bucket onto firm ground beside the trench, away from the pile. */
export const parkingExpert = (plan: DigPlan): Expert => {
  const swing = clamp(-plan.pile.swing / 2, -40, 40);
  return (observation) => {
    const { pose } = observation;
    if (Math.abs(pose.swing - swing) > 1) {
      const isClear = lowestPoint(observation) > SWING_HEIGHT - 0.1;
      const boom = lowestPoint(observation) > SWING_HEIGHT ? pose.boom : pose.boom + 12;
      return steer(observation, { boom, swing: isClear ? swing : pose.swing }, 0.6);
    }
    return observation.contact === 'none' ? steer(observation, { boom: pose.boom - 6 }, 0.3) : NO_COMMANDS;
  };
};
