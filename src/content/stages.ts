import type { CyclesDefinition, FillDefinition } from '#domain/exercises/buckets.ts';
import type { StageDefinition } from '#domain/exercises/stage-run.ts';
import type { StopTarget } from '#domain/exercises/stops.ts';
import type { TrenchDefinition } from '#domain/exercises/trench.ts';
import { type ArmPose, poseForTeeth, type ToothTarget } from '#domain/machine/geometry.ts';

/*
 * Targets and pass marks for every stage. Change the numbers here to tune the game. The wording is in en.ts and en-lessons.ts.
 * Angles are in degrees and distances in metres from the swing post.
 */

/** Bucket curled so its opening is level. */
const LEVEL = -45;

const startAt = (target: ToothTarget): ArmPose => {
  const pose = poseForTeeth(target);
  if (!pose) throw new Error(`The arm cannot start at ${JSON.stringify(target)}`);
  return pose;
};

const repeat = <T>(items: readonly T[], length: number): T[] =>
  Array.from({ length }, (_, index) => items[index % items.length] as T);

const BOOM_STOPS: readonly StopTarget[] = [
  { name: 'high', value: 58, tolerance: 5, hold: 2 },
  { name: 'low', value: 35, tolerance: 4, hold: 0.5 },
];
const DIPPER_STOPS: readonly StopTarget[] = [
  { name: 'far', value: 125, tolerance: 5, hold: 0.5 },
  { name: 'near', value: 62, tolerance: 5, hold: 0.5 },
];
const BUCKET_STOPS: readonly StopTarget[] = [
  { name: 'holding', value: LEVEL, tolerance: 10, hold: 0.6 },
  { name: 'empty', value: 95, tolerance: 10, hold: 0.6 },
  { name: 'ready', value: 45, tolerance: 10, hold: 0.6 },
];
const SWING_STOPS: readonly StopTarget[] = [
  { name: 'left', value: -45, tolerance: 5, hold: 0.5 },
  { name: 'centre', value: 0, tolerance: 5, hold: 0.5 },
  { name: 'right', value: 45, tolerance: 5, hold: 0.5 },
  { name: 'centre', value: 0, tolerance: 5, hold: 0.5 },
];

const PRACTICE_LANE = { from: 1.8, to: 4.6, width: 0.6 };
/** The piles are on the left, because the side view looks from the right and cuts that half of the ground away. */
const SMALL_PILE = { swing: -55, reach: 3.7, radius: 1 };
const LARGE_PILE = { swing: -60, reach: 3.9, radius: 1.4 };

const FULL_BUCKETS = { lane: PRACTICE_LANE, pile: SMALL_PILE, minFill: 0.8 };
const FILL: FillDefinition = {
  kind: 'fill',
  ...FULL_BUCKETS,
  buckets: 3,
  layer: { min: 0.075, max: 0.15 },
};
const CYCLES: CyclesDefinition = { kind: 'cycles', ...FULL_BUCKETS, buckets: 5, setback: 1 };

const TRENCH: TrenchDefinition = {
  kind: 'trench',
  lane: { from: 1.85, to: 4.85, width: 0.6 },
  pile: LARGE_PILE,
  depth: 1,
  within: 0.1,
  setback: 1,
};
const JOB_TRENCH: TrenchDefinition = { ...TRENCH, lane: { from: 2.2, to: 4.6, width: 0.6 }, depth: 0.6 };
const SHORT_TRENCH: TrenchDefinition = { ...TRENCH, lane: { from: 2.8, to: 4.4, width: 0.6 }, depth: 0.25 };

const READY_TO_DIG = startAt({ reach: 3.6, height: 0.6, attackAngle: 45, swing: 0 });

export const STAGES: readonly StageDefinition[] = [
  {
    id: 0,
    exercise: { kind: 'setup' },
    start: { boom: 40, dipper: 70, bucket: 100, swing: 0 },
    camera: 'side',
    weights: { accuracy: 1 },
    parSeconds: 90,
    allowedMistakes: 100,
  },
  {
    id: 1,
    exercise: { kind: 'stops', measure: 'boom', sequence: repeat(BOOM_STOPS, 5) },
    start: { boom: 35, dipper: 78, bucket: 112, swing: 0 },
    camera: 'side',
    weights: { accuracy: 0.5, smoothness: 0.3, safety: 0.2 },
    parSeconds: 25,
    allowedMistakes: 4,
  },
  {
    id: 2,
    exercise: {
      kind: 'stops',
      measure: 'dipper',
      sequence: repeat(DIPPER_STOPS, 5),
      prepare: { boom: 45 },
    },
    start: { boom: 32, dipper: 74, bucket: 102, swing: 0 },
    camera: 'side',
    weights: { accuracy: 0.5, smoothness: 0.3, safety: 0.2 },
    parSeconds: 30,
    allowedMistakes: 4,
  },
  {
    id: 3,
    exercise: { kind: 'stops', measure: 'attackAngle', sequence: repeat(BUCKET_STOPS, 9) },
    start: { boom: 45, dipper: 75, bucket: 30, swing: 0 },
    camera: 'side',
    weights: { accuracy: 0.6, smoothness: 0.4 },
    parSeconds: 35,
    allowedMistakes: 5,
  },
  {
    id: 4,
    exercise: {
      kind: 'stops',
      measure: 'swing',
      sequence: repeat(SWING_STOPS, 6),
      prepare: { clearance: 0.5 },
      walkers: 2,
    },
    start: { boom: 28, dipper: 80, bucket: 108, swing: 0 },
    camera: 'top',
    weights: { accuracy: 0.4, smoothness: 0.3, safety: 0.3 },
    parSeconds: 45,
    allowedMistakes: 4,
  },
  {
    id: 5,
    exercise: {
      kind: 'carryWater',
      from: -50,
      to: 50,
      reach: 3.4,
      fence: { swing: 0, height: 0.25 },
      maxSpill: 0.1,
    },
    start: startAt({ reach: 2.9, height: 0.39, attackAngle: LEVEL, swing: -50 }),
    camera: 'cab',
    weights: { accuracy: 0.6, smoothness: 0.3, safety: 0.1 },
    parSeconds: 25,
    allowedMistakes: 3,
  },
  {
    id: 6,
    exercise: {
      kind: 'paths',
      paths: [
        {
          name: 'line',
          plane: 'arm',
          points: [
            [4.4, 0.3],
            [1.9, 0.3],
          ],
          tolerance: 0.1,
        },
        {
          name: 'liftAndSwing',
          plane: 'swing',
          points: [
            [-40, 0.6],
            [40, 2],
          ],
          tolerance: 0.25,
        },
        {
          name: 'square',
          plane: 'arm',
          points: [
            [3, 0.6],
            [4, 0.6],
            [4, 1.6],
            [3, 1.6],
            [3, 0.6],
          ],
          tolerance: 0.2,
        },
      ],
    },
    start: startAt({ reach: 4, height: 0.9, attackAngle: 30, swing: 0 }),
    camera: 'side',
    weights: { accuracy: 0.5, smoothness: 0.2, coordination: 0.3 },
    parSeconds: 45,
    allowedMistakes: 6,
  },
  {
    id: 7,
    exercise: {
      kind: 'touches',
      spots: [
        { reach: 2.6, swing: -25 },
        { reach: 3.5, swing: -25 },
        { reach: 4.3, swing: -25 },
        { reach: 4.3, swing: 25 },
        { reach: 3.5, swing: 25 },
        { reach: 2.6, swing: 25 },
      ],
      within: 0.2,
      boomZone: { min: 22, max: 62, share: 0.8 },
      isStreak: false,
    },
    start: startAt({ reach: 3.2, height: 0.8, attackAngle: 45, swing: 0 }),
    camera: 'cab',
    weights: { accuracy: 0.5, smoothness: 0.2, coordination: 0.3 },
    parSeconds: 45,
    allowedMistakes: 5,
  },
  {
    id: 8,
    exercise: {
      kind: 'touches',
      spots: [
        { reach: 3.2, swing: 0 },
        { reach: 3.8, swing: -12 },
        { reach: 3, swing: 12 },
        { reach: 4.2, swing: 0 },
        { reach: 3.5, swing: 8 },
      ],
      within: 0.1,
      attack: { value: 45, tolerance: 10 },
      isStreak: true,
    },
    start: startAt({ reach: 3.4, height: 0.8, attackAngle: 10, swing: 0 }),
    camera: 'side',
    weights: { accuracy: 0.6, smoothness: 0.2, coordination: 0.2 },
    parSeconds: 40,
    allowedMistakes: 6,
  },
  {
    id: 9,
    exercise: FILL,
    example: { ...FILL, buckets: 1 },
    start: READY_TO_DIG,
    camera: 'side',
    weights: { digging: 0.5, accuracy: 0.3, smoothness: 0.1, coordination: 0.1 },
    parSeconds: 60,
    allowedMistakes: 6,
  },
  {
    id: 10,
    exercise: CYCLES,
    example: { ...CYCLES, buckets: 2 },
    start: READY_TO_DIG,
    camera: 'cab',
    weights: { digging: 0.3, accuracy: 0.1, smoothness: 0.15, coordination: 0.2, safety: 0.15, time: 0.1 },
    parSeconds: 100,
    allowedMistakes: 6,
  },
  {
    id: 11,
    exercise: TRENCH,
    example: SHORT_TRENCH,
    start: READY_TO_DIG,
    camera: 'side',
    weights: { accuracy: 0.3, digging: 0.2, smoothness: 0.1, coordination: 0.15, safety: 0.15, time: 0.1 },
    parSeconds: 420,
    allowedMistakes: 10,
  },
  {
    id: 12,
    exercise: { kind: 'job', trench: JOB_TRENCH },
    start: READY_TO_DIG,
    camera: 'cab',
    isCameraFixed: true,
    weights: { accuracy: 0.3, digging: 0.2, smoothness: 0.1, coordination: 0.15, safety: 0.15, time: 0.1 },
    parSeconds: 260,
    allowedMistakes: 8,
  },
];

export const FIRST_STAGE = 0;
/** Free Dig opens after this stage is passed. */
export const FREE_DIG_AFTER = 9;

export const FREE_DIG: StageDefinition = {
  id: 99,
  exercise: { kind: 'free' },
  start: READY_TO_DIG,
  camera: 'cab',
  weights: {},
  parSeconds: 0,
  allowedMistakes: 0,
};
