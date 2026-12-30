import { atan2Deg, clamp } from '#shared/math.ts';
import { type WorldPoint, worldPoint } from '../machine/geometry.ts';
import { type Observation, TICK } from './observation.ts';

const GRAVITY = 9.81;
/** How quickly the water rocks back and forth, in radians per second. */
const SLOSH_FREQUENCY = 5;
const SLOSH_DAMPING = 0.35;
/** Tilt in degrees before water runs over the rim of a full bucket. */
const FREEBOARD = 12;
/** Extra tilt allowed for each full bucket already lost. */
const FREEBOARD_GAIN = 60;
/** Share of a bucket lost per second for each degree over the rim. */
const SPILL_RATE = 0.03;
/** Knocks are limited so one hard bump does not empty the bucket at once. */
const MAX_ACCELERATION = 12;

interface Slosh {
  angle: number;
  speed: number;
}

/** Water in a level bucket. It leans when the bucket speeds up, slows down or tilts. */
export class WaterBucket {
  #level = 1;
  #tilt = 0;
  readonly #alongArm: Slosh = { angle: 0, speed: 0 };
  readonly #acrossArm: Slosh = { angle: 0, speed: 0 };
  #lastPosition: WorldPoint | null = null;
  #lastVelocity: WorldPoint = { x: 0, y: 0, z: 0 };

  /** Share of the water still in the bucket. */
  get level(): number {
    return this.#level;
  }

  /** Current lean of the water against the rim, in degrees. */
  get tilt(): number {
    return this.#tilt;
  }

  update({ geometry, pose }: Observation): void {
    const position = worldPoint(geometry.wrist, pose.swing);
    const last = this.#lastPosition ?? position;
    const velocity = {
      x: (position.x - last.x) / TICK,
      y: (position.y - last.y) / TICK,
      z: (position.z - last.z) / TICK,
    };
    const push = (axis: 'x' | 'y' | 'z'): number =>
      clamp((velocity[axis] - this.#lastVelocity[axis]) / TICK, -MAX_ACCELERATION, MAX_ACCELERATION);
    const [x, y, z] = [push('x'), push('y'), push('z')];
    this.#lastPosition = position;
    this.#lastVelocity = velocity;

    const outward = worldPoint({ reach: 1, height: 0 }, pose.swing);
    const weight = Math.max(2, GRAVITY + y);
    this.#rock(this.#alongArm, atan2Deg(x * outward.x + z * outward.z, weight));
    this.#rock(this.#acrossArm, atan2Deg(-x * outward.z + z * outward.x, weight));

    this.#tilt = Math.hypot(this.#alongArm.angle + geometry.mouthTilt, this.#acrossArm.angle);
    const over = this.#tilt - FREEBOARD - FREEBOARD_GAIN * (1 - this.#level);
    if (over > 0) this.#level = Math.max(0, this.#level - over * SPILL_RATE * TICK);
  }

  #rock(slosh: Slosh, resting: number): void {
    const pull = SLOSH_FREQUENCY ** 2 * (resting - slosh.angle);
    slosh.speed += (pull - 2 * SLOSH_DAMPING * SLOSH_FREQUENCY * slosh.speed) * TICK;
    slosh.angle += slosh.speed * TICK;
  }
}
