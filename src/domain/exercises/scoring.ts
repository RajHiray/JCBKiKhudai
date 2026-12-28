import { clamp } from '#shared/math.ts';
import { MACHINE_FUNCTIONS } from '../controls/movements.ts';
import { MACHINE } from '../machine/spec.ts';
import { type Observation, TICK } from '../worksite/observation.ts';
import { isSerious, type Mistake } from './exercise.ts';

export const SCORE_CATEGORIES = [
  'accuracy',
  'smoothness',
  'coordination',
  'digging',
  'safety',
  'time',
] as const;
export type ScoreCategory = (typeof SCORE_CATEGORIES)[number];

/** How much each category counts. Categories left out are not scored. */
export type ScoreWeights = Readonly<Partial<Record<ScoreCategory, number>>>;

export interface Score {
  readonly points: number;
  readonly stars: 0 | 1 | 2 | 3;
  /** 0..1 per scored category. */
  readonly categories: Readonly<Partial<Record<ScoreCategory, number>>>;
}

/** Points for meeting the pass mark. The rest is earned by doing it well. */
export const PASS_POINTS = 70;

const MINOR_SAFETY: readonly Mistake[] = ['touchedGround', 'lowSwing', 'sideLoad', 'nearEdge'];
const JERKY: readonly Mistake[] = ['jerk', 'impact'];
const JERKS_PER_MINUTE_LIMIT = 12;
const SHORTEST_MOVING_TIME = 20;
/** Using two or more movements for this share of the time earns full coordination. */
const GOOD_COORDINATION = 0.45;
const MOVING_SHARE = 0.05;

/** Measures how the arm was moved, whatever the exercise. */
export class MovementRecord {
  #moving = 0;
  #combined = 0;

  update({ velocity, speedScale }: Observation): void {
    const active = MACHINE_FUNCTIONS.filter(
      (joint) => Math.abs(velocity[joint]) > MACHINE.joints[joint].speed * speedScale * MOVING_SHARE,
    ).length;
    if (active > 0) this.#moving += TICK;
    if (active > 1) this.#combined += TICK;
  }

  get movingSeconds(): number {
    return this.#moving;
  }

  get coordination(): number {
    return this.#moving === 0 ? 0 : clamp(this.#combined / this.#moving / GOOD_COORDINATION, 0, 1);
  }
}

export interface ScoreInput {
  readonly isPassed: boolean;
  /** Share of the exercise finished, 0..1. */
  readonly progress: number;
  readonly accuracy: number;
  readonly digging: number | null;
  readonly movement: Pick<MovementRecord, 'movingSeconds' | 'coordination'>;
  readonly mistakes: readonly Mistake[];
  readonly seconds: number;
  /** Time a practised operator needs. */
  readonly parSeconds: number;
  readonly weights: ScoreWeights;
}

const count = (mistakes: readonly Mistake[], kinds: readonly Mistake[]): number =>
  mistakes.filter((mistake) => kinds.includes(mistake)).length;

export const scoreRun = (input: ScoreInput): Score => {
  const { mistakes, movement, weights } = input;
  const movingMinutes = Math.max(movement.movingSeconds, SHORTEST_MOVING_TIME) / 60;
  const stalls = count(mistakes, ['stall']);
  const measured: Record<ScoreCategory, number> = {
    accuracy: input.accuracy,
    smoothness: 1 - count(mistakes, JERKY) / movingMinutes / JERKS_PER_MINUTE_LIMIT,
    coordination: movement.coordination,
    digging: (input.digging ?? 0) - 0.1 * stalls,
    safety: mistakes.some(isSerious) ? 0 : 1 - 0.25 * count(mistakes, MINOR_SAFETY),
    time: input.seconds === 0 ? 1 : input.parSeconds / input.seconds,
  };

  const categories: Partial<Record<ScoreCategory, number>> = {};
  let total = 0;
  let weight = 0;
  for (const category of SCORE_CATEGORIES) {
    const share = weights[category];
    if (share === undefined) continue;
    const value = clamp(measured[category], 0, 1);
    categories[category] = value;
    total += value * share;
    weight += share;
  }
  const quality = weight === 0 ? 1 : total / weight;
  const points = input.isPassed
    ? Math.round(PASS_POINTS + (100 - PASS_POINTS) * quality)
    : Math.min(PASS_POINTS - 1, Math.round(PASS_POINTS * clamp(input.progress, 0, 1)));
  return { points, stars: starsFor(points), categories };
};

const starsFor = (points: number): Score['stars'] => {
  if (points >= 92) return 3;
  if (points >= 82) return 2;
  return points >= PASS_POINTS ? 1 : 0;
};
