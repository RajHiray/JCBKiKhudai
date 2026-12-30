import { approach, clamp, lerp } from '#shared/math.ts';
import {
  type Commands,
  MACHINE_FUNCTIONS,
  type MachineFunction,
  NO_COMMANDS,
} from '../controls/movements.ts';
import { type ArmGeometry, type ArmPose, armGeometry, groundPoint, worldPoint } from '../machine/geometry.ts';
import { MACHINE } from '../machine/spec.ts';
import { type Cut, SoilGrid } from '../soil/soil-grid.ts';
import { BucketLoad, LayerRecord } from './bucket-load.ts';
import { type Contact, type Observation, type SiteEvent, type Spill, TICK } from './observation.ts';
import { allowanceFor, biteDepth, type Obstacle, surfaceUnder } from './resistance.ts';

export interface WorksiteOptions {
  readonly start: ArmPose;
  /** 1 is normal speed. */
  readonly speedScale?: number;
  readonly soil?: SoilGrid;
}

/** Losing more than this share of full speed at once is a hard stop. */
const HARD_STOP = 0.3;
/** Changing a command by more than this within JERK_TICKS counts as a jerk. */
const JERK_CHANGE = 0.6;
const JERK_TICKS = 6;
const STALL_SECONDS = 0.4;
/** A problem must be gone this long before it is reported again. */
const REPORT_AGAIN_SECONDS = 1;
/** Digging in this area undermines the stabilisers: how far it reaches behind and to each side, in metres. */
export const NO_DIG_ZONE = { distance: 1.5, halfWidth: 1.3 };
/** Scratches are harmless. A hole deeper than this lets the ground give way. */
const UNDERMINING_DEPTH = 0.15;
const TOUCHING = 0.015;
const EDGE_SAMPLES = 25;

type Joints = Record<MachineFunction, number>;

/** The machine and the ground, advanced in fixed steps by the operator's commands. */
export class Worksite {
  readonly soil: SoilGrid;
  readonly #speedScale: number;
  readonly #bucket = new BucketLoad();
  readonly #layer = new LayerRecord();
  readonly #lastReported = new Map<SiteEvent, number>();
  #pose: ArmPose;
  #geometry: ArmGeometry;
  #velocity: Joints = { ...NO_COMMANDS };
  #recentCommands: Commands[] = [];
  #stalledFor = 0;
  #ticks = 0;

  constructor({ start, speedScale = 1, soil = new SoilGrid() }: WorksiteOptions) {
    this.soil = soil;
    this.#speedScale = speedScale;
    this.#pose = start;
    this.#geometry = armGeometry(start);
  }

  /** Advances the site by one TICK. */
  step(commands: Commands): Observation {
    this.#ticks += 1;
    const events: SiteEvent[] = [];
    const before = this.#pose;
    const obstacles = this.#moveArm(commands, events);
    this.#dig(before, events);
    const spill = this.#pour();
    this.soil.settle();
    this.#noticeStall(commands, obstacles, events);
    if (this.#isJerk(commands)) this.#report('jerk', events);
    return this.#observe(commands, spill, events);
  }

  /** The current situation, before anything has moved. */
  look(): Observation {
    return this.#observe(NO_COMMANDS, null, []);
  }

  #moveArm(commands: Commands, events: SiteEvent[]): Map<MachineFunction, Obstacle> {
    const obstacles = new Map<MachineFunction, Obstacle>();
    for (const joint of MACHINE_FUNCTIONS) {
      const { speed, acceleration, min, max } = MACHINE.joints[joint];
      const top = speed * this.#speedScale;
      const change = acceleration * this.#speedScale * TICK;
      const wanted = approach(this.#velocity[joint], commands[joint] * top, change);
      const { share, obstacle } = allowanceFor(joint, wanted * TICK, this.#pose, this.#geometry, this.soil);
      const allowed = clamp(wanted, -top * share, top * share);
      const next = clamp(this.#pose[joint] + allowed * TICK, min, max);
      const reached = next === min || next === max ? 0 : allowed;
      if (Math.abs(wanted) - Math.abs(reached) > HARD_STOP * top) this.#report('impact', events);
      if (share < 0.12) obstacles.set(joint, obstacle);
      this.#velocity[joint] = reached;
      // The next joint is checked from here, so two joints moving together cannot slip past an obstacle.
      this.#pose = { ...this.#pose, [joint]: next };
      this.#geometry = armGeometry(this.#pose);
    }
    if ([...obstacles.values()].includes('machine')) this.#report('machineContact', events);
    if (obstacles.get('swing') === 'sideWall' && Math.abs(commands.swing) > 0.15)
      this.#report('sideLoad', events);
    return obstacles;
  }

  /** Drags the row of teeth from the previous pose to the current one and collects the soil in its way. */
  #dig(before: ArmPose, events: SiteEvent[]): void {
    const { swing } = this.#pose;
    const from = armGeometry(before).teeth;
    const to = this.#geometry.teeth;
    const distance = Math.hypot(to.reach - from.reach, to.height - from.height);
    const steps = Math.max(1, Math.ceil(distance / (this.soil.cellSize / 2)));
    let collected = 0;
    for (let step = 1; step <= steps; step += 1) {
      const share = step / steps;
      const reach = lerp(from.reach, to.reach, share);
      const height = lerp(from.height, to.height, share);
      const turn = lerp(before.swing, swing, share);
      collected += this.#scrape(reach, turn, height, (cell, { thickness, firm, volume }) => {
        this.#layer.add(cell, thickness, volume);
        if (firm > 0 && height < -UNDERMINING_DEPTH && this.#isBesideStabilisers(cell)) {
          this.#report('undermining', events);
        }
      });
    }
    const overflow = this.#bucket.add(collected);
    let pushedAside = overflow;
    for (const point of [this.#geometry.heel, this.#geometry.back]) {
      pushedAside += this.#scrape(point.reach, swing, point.height);
    }
    this.soil.deposit(groundPoint(to.reach - 0.15, swing), pushedAside, 0.2);
  }

  #isBesideStabilisers(cell: number): boolean {
    const { x, z } = this.soil.centreOf(cell);
    return z > -NO_DIG_ZONE.distance && Math.abs(x) < NO_DIG_ZONE.halfWidth;
  }

  /** Lowers the ground to `height` across the bucket's width and returns the loose volume removed. */
  #scrape(reach: number, swing: number, height: number, onCut?: (cell: number, cut: Cut) => void): number {
    let total = 0;
    for (let sample = 0; sample < EDGE_SAMPLES; sample += 1) {
      const sideways = (sample / (EDGE_SAMPLES - 1) - 0.5) * MACHINE.bucket.width;
      const cell = this.soil.cellAt(groundPoint(reach, swing, sideways));
      if (cell === null) continue;
      const cut = this.soil.cut(cell, height);
      if (cut.volume === 0) continue;
      total += cut.volume;
      onCut?.(cell, cut);
    }
    return total;
  }

  #pour(): Spill | null {
    const { teeth, mouthTilt } = this.#geometry;
    const isBuried = biteDepth(this.soil, teeth, this.#pose.swing) > 0.03;
    // Soil in front of a buried bucket keeps the load in at steeper angles.
    const volume = this.#bucket.pour(isBuried ? mouthTilt - 50 : mouthTilt, TICK);
    if (this.#bucket.share < 0.05 && !isBuried) this.#layer.clear();
    if (volume === 0) return null;
    const at = groundPoint(teeth.reach, this.#pose.swing);
    const drop = Math.max(0, teeth.height - this.soil.heightAt(at));
    this.soil.deposit(at, volume, 0.25 + 0.1 * drop);
    return { volume, at };
  }

  #noticeStall(commands: Commands, obstacles: Map<MachineFunction, Obstacle>, events: SiteEvent[]): void {
    const isStuck = MACHINE_FUNCTIONS.some(
      (joint) => obstacles.get(joint) === 'soil' && Math.abs(commands[joint]) > 0.35,
    );
    this.#stalledFor = isStuck ? this.#stalledFor + TICK : 0;
    if (this.#stalledFor > STALL_SECONDS) this.#report('stall', events);
  }

  #isJerk(commands: Commands): boolean {
    this.#recentCommands.push(commands);
    if (this.#recentCommands.length <= JERK_TICKS) return false;
    const earlier = this.#recentCommands.shift() as Commands;
    return MACHINE_FUNCTIONS.some((joint) => Math.abs(commands[joint] - earlier[joint]) > JERK_CHANGE);
  }

  /** Adds an event unless the same problem is still going on. */
  #report(event: SiteEvent, events: SiteEvent[]): void {
    const now = this.#ticks * TICK;
    const last = this.#lastReported.get(event) ?? Number.NEGATIVE_INFINITY;
    this.#lastReported.set(event, now);
    if (now - last > REPORT_AGAIN_SECONDS) events.push(event);
  }

  #observe(commands: Commands, spill: Spill | null, events: readonly SiteEvent[]): Observation {
    const geometry = this.#geometry;
    const { swing } = this.#pose;
    const gapUnder = (part: 'teeth' | 'heel' | 'back'): number =>
      geometry[part].height - surfaceUnder(this.soil, geometry[part].reach, swing);
    const teethGap = gapUnder('teeth');
    const backGap = Math.min(gapUnder('heel'), gapUnder('back'));
    const isTeethDown = teethGap <= TOUCHING && geometry.teeth.height < geometry.heel.height;
    const contact: Contact = isTeethDown ? 'teeth' : backGap <= TOUCHING ? 'back' : 'none';
    return {
      time: this.#ticks * TICK,
      speedScale: this.#speedScale,
      commands,
      pose: this.#pose,
      velocity: { ...this.#velocity },
      geometry,
      teeth: worldPoint(geometry.teeth, swing),
      clearance: Math.min(teethGap, backGap),
      depth: Math.max(0, biteDepth(this.soil, geometry.teeth, swing)),
      contact,
      load: this.#bucket.share,
      layer: this.#layer.layer,
      spill,
      events,
      soil: this.soil,
    };
  }
}
