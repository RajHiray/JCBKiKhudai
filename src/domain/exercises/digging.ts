import type { GroundPoint } from '../machine/geometry.ts';
import { type Observation, TICK } from '../worksite/observation.ts';

/** Ground to be dug, straight behind the machine. Distances are from the swing post, in metres. */
export interface DigLane {
  readonly from: number;
  readonly to: number;
  readonly width: number;
}

/** Where dug soil should go. */
export interface PileSpot {
  readonly swing: number;
  readonly reach: number;
  readonly radius: number;
}

/** Distance from the nearest edge of the lane, or 0 inside it. */
export const distanceFromLane = ({ x, z }: GroundPoint, { from, to, width }: DigLane): number =>
  Math.hypot(Math.max(0, Math.abs(x) - width / 2), Math.max(0, from + z, -z - to));

const CARRY_HEIGHT = 0.35;
const SETTLED_SECONDS = 0.4;
const EMPTY = 0.05;
const WORTH_CARRYING = 0.1;

/** Follows each bucketful from the ground to the place where it is emptied. */
export class Bucketful {
  #isCarrying = false;
  #settledFor = 0;
  #fill = 0;

  get isCarrying(): boolean {
    return this.#isCarrying;
  }

  /** How full the bucket was when it was last lifted out. */
  get fill(): number {
    return this.#fill;
  }

  update({ load, clearance, spill }: Observation): 'lifted' | 'emptied' | null {
    if (this.#isCarrying) {
      if (load >= EMPTY) return null;
      this.#isCarrying = false;
      return 'emptied';
    }
    const isSettled = load > WORTH_CARRYING && clearance > CARRY_HEIGHT && spill === null;
    this.#settledFor = isSettled ? this.#settledFor + TICK : 0;
    if (this.#settledFor < SETTLED_SECONDS) return null;
    this.#settledFor = 0;
    this.#isCarrying = true;
    this.#fill = Math.min(1, load);
    return 'lifted';
  }
}
