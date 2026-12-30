import { clamp, lerp, median, progressBetween } from '#shared/math.ts';
import { MACHINE } from '../machine/spec.ts';
import type { Layer } from './observation.ts';

/** A bucket can be filled slightly above its rim. */
const HEAPED = 1.1;
/** Full buckets that can pour out per second. */
const POUR_RATE = 1.6;

/** [mouth tilt in degrees, share of a full bucket that stays in] */
const HOLDING_CURVE = [
  [35, HEAPED],
  [75, 0.8],
  [100, 0.25],
  [125, 0],
] as const;

/** How full the bucket can stay at a given tilt. 0 degrees is level and 90 faces the machine. */
export const holdingShare = (mouthTilt: number): number => {
  let [fromTilt, fromShare] = HOLDING_CURVE[0] as readonly [number, number];
  for (const [toTilt, toShare] of HOLDING_CURVE) {
    if (mouthTilt <= toTilt) return lerp(fromShare, toShare, progressBetween(fromTilt, toTilt, mouthTilt));
    [fromTilt, fromShare] = [toTilt, toShare];
  }
  return 0;
};

/** Soil in the bucket. Volumes in and out are loose cubic metres. */
export class BucketLoad {
  #share = 0;

  /** 1 is level full. */
  get share(): number {
    return this.#share;
  }

  /** Takes in soil and returns what did not fit. */
  add(volume: number): number {
    const wanted = this.#share + volume / MACHINE.bucket.capacity;
    this.#share = Math.min(wanted, HEAPED);
    return (wanted - this.#share) * MACHINE.bucket.capacity;
  }

  /** Lets out what the bucket cannot hold at this tilt and returns the volume lost. */
  pour(mouthTilt: number, seconds: number): number {
    const lost = clamp(this.#share - holdingShare(mouthTilt), 0, POUR_RATE * seconds);
    this.#share -= lost;
    return lost * MACHINE.bucket.capacity;
  }
}

/** Measures the layer taken off since the bucket was last empty. */
export class LayerRecord {
  readonly #thickness = new Map<number, number>();
  #volume = 0;

  add(cell: number, thickness: number, volume: number): void {
    this.#thickness.set(cell, (this.#thickness.get(cell) ?? 0) + thickness);
    this.#volume += volume;
  }

  clear(): void {
    this.#thickness.clear();
    this.#volume = 0;
  }

  get layer(): Layer {
    return { thickness: median([...this.#thickness.values()]), volume: this.#volume };
  }
}
