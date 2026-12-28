import { cosDeg, mean, median, progressBetween, sinDeg, smoothstep } from '#shared/math.ts';
import type { MachineFunction } from '../controls/movements.ts';
import {
  type ArmGeometry,
  type ArmPose,
  groundPoint,
  type PlanePoint,
  type WorldPoint,
  worldPoint,
} from '../machine/geometry.ts';
import { MACHINE } from '../machine/spec.ts';
import type { SoilGrid } from '../soil/soil-grid.ts';

export type Obstacle = 'none' | 'soil' | 'ground' | 'sideWall' | 'machine';

export interface Allowance {
  /** Share of full speed the joint can still reach, 0..1. */
  readonly share: number;
  readonly obstacle: Obstacle;
}

const FREE: Allowance = { share: 1, obstacle: 'none' };

/** Digging deeper than this in one go slows the arm. */
const EASY_BITE = 0.08;
/** Digging this deep stops the arm. */
const STALL_BITE = 0.32;
/** With less speed than this left, the arm cannot push on at all. */
const STUCK_SHARE = 0.15;
const ACROSS_BUCKET = [-0.24, -0.12, 0, 0.12, 0.24];

/** Ground height under the bucket, ignoring a corner that overlaps a trench edge. */
export const surfaceUnder = (soil: SoilGrid, reach: number, swing: number): number =>
  median(ACROSS_BUCKET.map((sideways) => soil.heightAt(groundPoint(reach, swing, sideways))));

/** Average ground height just past the teeth. `direction` is -1 toward the machine and 1 away from it. */
const surfaceBeyond = (soil: SoilGrid, reach: number, swing: number, direction: 1 | -1): number =>
  mean([0.06, 0.12].map((distance) => surfaceUnder(soil, reach + direction * distance, swing)));

/** How far below the ground in front of them the teeth are. */
export const biteDepth = (soil: SoilGrid, teeth: PlanePoint, swing: number): number =>
  surfaceBeyond(soil, teeth.reach, swing, -1) - teeth.height;

/** Space taken by the rear frame and the stabilisers. */
export const isInsideMachine = ({ x, y, z }: WorldPoint): boolean =>
  Math.abs(x) < 1.3 && z > -0.95 && y < 1.9;

const rotate = (point: PlanePoint, pivot: PlanePoint, degrees: number): PlanePoint => {
  const across = point.reach - pivot.reach;
  const up = point.height - pivot.height;
  return {
    reach: pivot.reach + across * cosDeg(degrees) - up * sinDeg(degrees),
    height: pivot.height + across * sinDeg(degrees) + up * cosDeg(degrees),
  };
};

/** Teeth that are too flat or too steep cut badly, so the arm stalls sooner. */
const cuttingQuality = (attackAngle: number): number =>
  attackAngle < 40 ? 0.5 + 0.5 * smoothstep(-15, 10, attackAngle) : 1 - 0.6 * smoothstep(65, 95, attackAngle);

/** How easily the teeth sink in. A flat bucket only presses on the ground. */
const entryQuality = (attackAngle: number): number =>
  0.7 * smoothstep(5, 30, attackAngle) * (1 - 0.6 * smoothstep(90, 120, attackAngle));

/** Slows or stops a joint that pushes the bucket into the ground or into the machine. */
const inPlaneAllowance = (
  joint: Exclude<MachineFunction, 'swing'>,
  step: number,
  { swing }: ArmPose,
  geometry: ArmGeometry,
  soil: SoilGrid,
): Allowance => {
  const pivot = { boom: MACHINE.boomPivot, dipper: geometry.elbow, bucket: geometry.wrist }[joint];
  const after = (point: PlanePoint): PlanePoint => rotate(point, pivot, joint === 'bucket' ? -step : step);
  const surface = (reach: number): number => surfaceUnder(soil, reach, swing);

  const teeth = after(geometry.teeth);
  const across = teeth.reach - geometry.teeth.reach;
  const up = teeth.height - geometry.teeth.height;
  const distance = Math.hypot(across, up);
  if (distance === 0) return FREE;

  for (const point of [geometry.teeth, geometry.heel, geometry.wrist]) {
    const enters = isInsideMachine(worldPoint(after(point), swing));
    if (enters && !isInsideMachine(worldPoint(point, swing))) return { share: 0, obstacle: 'machine' };
  }

  for (const point of [geometry.heel, geometry.back, geometry.wrist]) {
    const next = after(point);
    if (surface(next.reach) <= next.height) continue;
    const restsOnBack = next.height < point.height && next.height <= teeth.height + 0.03;
    const pushesOutward = next.reach > point.reach && surface(next.reach + 0.08) - next.height > 0.1;
    if (restsOnBack || pushesOutward) return { share: 0, obstacle: 'ground' };
  }

  const bite = surfaceBeyond(soil, geometry.teeth.reach, swing, -1) - teeth.height;
  let share = 1;
  if (across < 0) {
    const stallsAt = STALL_BITE * cuttingQuality(geometry.attackAngle);
    share *= 1 - (-across / distance) * smoothstep(EASY_BITE, stallsAt, bite);
  } else if (surfaceBeyond(soil, geometry.teeth.reach, swing, 1) - teeth.height > 0.05) {
    share *= 1 - across / distance;
  }
  if (up < 0 && surface(teeth.reach) > teeth.height) {
    const sinks = entryQuality(geometry.attackAngle) * (1 - smoothstep(0.12, STALL_BITE, bite));
    share *= 1 - (-up / distance) * (1 - sinks);
  }
  return { share: progressBetween(STUCK_SHARE, 1, share), obstacle: share < 1 ? 'soil' : 'none' };
};

const swingAllowance = (
  step: number,
  { swing }: ArmPose,
  geometry: ArmGeometry,
  soil: SoilGrid,
): Allowance => {
  const beside = Math.sign(step) * (MACHINE.bucket.width / 2 + 0.06);
  for (const point of [geometry.teeth, geometry.heel]) {
    const wall = soil.heightAt(groundPoint(point.reach, swing, beside)) - point.height;
    if (wall > 0.06) return { share: 0, obstacle: 'sideWall' };
  }
  for (const point of [geometry.teeth, geometry.heel, geometry.wrist]) {
    const enters = isInsideMachine(worldPoint(point, swing + step));
    if (enters && !isInsideMachine(worldPoint(point, swing))) return { share: 0, obstacle: 'machine' };
  }
  return FREE;
};

/** How much of a joint's speed is left when it tries to turn by `step` degrees. */
export const allowanceFor = (
  joint: MachineFunction,
  step: number,
  pose: ArmPose,
  geometry: ArmGeometry,
  soil: SoilGrid,
): Allowance => {
  if (step === 0) return FREE;
  return joint === 'swing'
    ? swingAllowance(step, pose, geometry, soil)
    : inPlaneAllowance(joint, step, pose, geometry, soil);
};
