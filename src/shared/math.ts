const RADIANS_PER_DEGREE = Math.PI / 180;

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const lerp = (from: number, to: number, share: number): number => from + (to - from) * share;

/** How far `value` is on the way from `from` to `to`, limited to 0..1. */
export const progressBetween = (from: number, to: number, value: number): number =>
  from === to ? Number(value >= to) : clamp((value - from) / (to - from), 0, 1);

/** Like `progressBetween`, but easing in and out. */
export const smoothstep = (from: number, to: number, value: number): number => {
  const share = progressBetween(from, to, value);
  return share * share * (3 - 2 * share);
};

/** Moves `current` toward `target` by at most `maxChange`. */
export const approach = (current: number, target: number, maxChange: number): number =>
  current + clamp(target - current, -maxChange, maxChange);

export const toRadians = (degrees: number): number => degrees * RADIANS_PER_DEGREE;
export const sinDeg = (degrees: number): number => Math.sin(toRadians(degrees));
export const cosDeg = (degrees: number): number => Math.cos(toRadians(degrees));
export const tanDeg = (degrees: number): number => Math.tan(toRadians(degrees));
export const atan2Deg = (y: number, x: number): number => Math.atan2(y, x) / RADIANS_PER_DEGREE;
export const acosDeg = (cosine: number): number => Math.acos(clamp(cosine, -1, 1)) / RADIANS_PER_DEGREE;

/** Wraps an angle to -180 (exclusive) .. 180. */
export const wrapDegrees = (degrees: number): number => {
  const wrapped = ((degrees % 360) + 360) % 360;
  return wrapped > 180 ? wrapped - 360 : wrapped;
};

export const mean = (values: readonly number[]): number =>
  values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;

/** Value below which `share` (0..1) of the values lie. */
export const percentile = (values: readonly number[], share: number): number => {
  if (values.length === 0) return 0;
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.round(clamp(share, 0, 1) * (sorted.length - 1))] as number;
};

export const median = (values: readonly number[]): number => percentile(values, 0.5);
