import { describe, expect, test } from 'vitest';
import { PlaySession } from '#application/play-session.ts';
import { ENGLISH } from '#content/en.ts';
import { STAGES } from '#content/stages.ts';
import { type Commands, NO_COMMANDS } from '#domain/controls/movements.ts';
import {
  type ControlPattern,
  commandsFromSticks,
  ISO_PATTERN,
  SAE_PATTERN,
  type Sticks,
  sticksFromCommands,
} from '#domain/controls/pattern.ts';
import type { RunMode, StageDefinition } from '#domain/exercises/stage-run.ts';
import { TICK } from '#domain/worksite/observation.ts';
import { taskText } from '#presentation/ui/format.ts';
import { seededRandom } from '#shared/random.ts';
import { runWithExpert, stageById } from './support.ts';

/** Every function on an unusual stick, to prove that custom layouts really work. */
const CUSTOM_PATTERN: ControlPattern = {
  boom: { side: 'right', direction: 'left' },
  dipper: { side: 'left', direction: 'back' },
  bucket: { side: 'left', direction: 'right' },
  swing: { side: 'right', direction: 'forward' },
};

describe('every stage can be passed with the sticks', () => {
  for (const stage of STAGES) {
    test(`stage ${stage.id} as a test`, () => {
      const { result } = runWithExpert(stage, 'test', SAE_PATTERN);
      expect(result).toMatchObject({ isPassed: true });
      expect(result?.score.points).toBeGreaterThanOrEqual(90);
    });
  }

  test.for([
    ['ISO', ISO_PATTERN],
    ['custom', CUSTOM_PATTERN],
  ] as const)('with the %s pattern', ([, pattern]) => {
    for (const stage of STAGES.filter(({ id }) => id <= 10)) {
      expect(runWithExpert(stage, 'test', pattern).result, `stage ${stage.id}`).toMatchObject({
        isPassed: true,
      });
    }
  });

  test('at half speed in practice', () => {
    for (const stage of STAGES.filter(({ id }) => id <= 10)) {
      expect(runWithExpert(stage, 'practise', SAE_PATTERN).result, `stage ${stage.id}`).toMatchObject({
        isPassed: true,
      });
    }
  });
});

/** A beginner who pushes the sticks at random for a while, then follows the hint ring, again and again. */
const wanderAndFollowHints = (stage: StageDefinition, seed: number): PlaySession => {
  const random = seededRandom(seed);
  const session = new PlaySession({ stage, mode: 'practise', pattern: SAE_PATTERN, random });
  const push = (): number => (random() < 0.4 ? 0 : random() * 2 - 1);
  const go = (seconds: number, sticks: () => Sticks): void => {
    for (let time = 0; time < seconds; time += TICK) session.advance(TICK, sticks());
  };
  for (let round = 0; round < 4; round += 1) {
    const astray: Sticks = { left: { x: push(), y: push() }, right: { x: push(), y: push() } };
    go(1.5 + random() * 2, () => astray);
    go(6 + random() * 10, () => session.advice);
  }
  go(400, () => session.advice);
  return session;
};

/** Holds the sticks for a while, may lower the bucket to the ground, and then follows the hints to the first marker. */
const strayThenFollowHints = (stage: StageDefinition, stray: Partial<Commands>, isLowered: boolean) => {
  const random = seededRandom(1);
  const session = new PlaySession({ stage, mode: 'practise', pattern: SAE_PATTERN, random });
  const push = (commands: Partial<Commands>): void => {
    session.advance(TICK, sticksFromCommands({ ...NO_COMMANDS, ...commands }, SAE_PATTERN));
  };
  for (let time = 0; time < 2; time += TICK) push(stray);
  while (isLowered && session.run.observation.contact === 'none') push({ boom: -0.6 });
  let touches = 0;
  let wasLoweringBoom = false;
  while (session.run.exercise.progress.done === 0 && session.run.observation.time < 60) {
    const { advice } = session;
    wasLoweringBoom ||= commandsFromSticks(advice, SAE_PATTERN).boom < -0.05;
    touches += session.advance(TICK, advice).filter((mistake) => mistake === 'touchedGround').length;
  }
  return { done: session.run.exercise.progress.done, touches, wasLoweringBoom };
};

describe('hints', () => {
  test.for([2, 4])('leave a boom alone that is raised higher than stage %i needs', (id) => {
    const { done, wasLoweringBoom } = strayThenFollowHints(stageById(id), { boom: 0.8 }, false);
    expect({ done, wasLoweringBoom }).toEqual({ done: 1, wasLoweringBoom: false });
  });

  test.for<[string, Partial<Commands>]>([
    ['the dipper far out', { dipper: 1 }],
    ['the bucket curled', { bucket: 1 }],
  ])('lift well clear after touching the ground with %s', ([, stray]) => {
    const { done, touches } = strayThenFollowHints(stageById(1), stray, true);
    expect({ done, touches }).toEqual({ done: 1, touches: 0 });
  });

  const stages = STAGES.filter(({ id }) => id >= 1 && id <= 10);
  test.for(stages.map((stage) => [stage.id, stage] as const))(
    'lead to the end of stage %i, whatever the player did before',
    ([, stage]) => {
      // Spilled water or poorly filled buckets can already have failed the run before the hints take over.
      const isEndEnough = stage.exercise.kind === 'carryWater' || stage.exercise.kind === 'cycles';
      const wanted = isEndEnough ? /passed|failed/ : /passed/;
      for (const seed of [2, 10, 37, 53]) {
        expect(wanderAndFollowHints(stage, seed).run.status, `seed ${seed}`).toMatch(wanted);
      }
    },
  );
});

describe('demonstrations', () => {
  const mode: RunMode = 'watch';

  /** Numbers anywhere inside a value, to find any that are not real numbers. */
  const numbersIn = (value: unknown): number[] =>
    typeof value === 'number'
      ? [value]
      : typeof value === 'object' && value !== null
        ? Object.values(value).flatMap(numbersIn)
        : [];

  test.for(STAGES.map((stage) => [stage.id, stage] as const))(
    'stage %i always tells and shows the player something sensible',
    ([, stage]) => {
      const instructions = new Set<string>();
      runWithExpert(stage, mode, SAE_PATTERN, ({ exercise, observation }) => {
        instructions.add(taskText(ENGLISH, exercise.task));
        const { markers, progress } = exercise;
        const gauge = exercise.gaugeFor(observation);
        expect(numbersIn(markers).every(Number.isFinite)).toBe(true);
        expect(progress.done).toBeLessThanOrEqual(progress.total);
        if (!gauge) return;
        expect(gauge.from).toBeLessThan(gauge.to);
        expect(gauge.value).toBeGreaterThanOrEqual(gauge.min);
        expect(gauge.value).toBeLessThanOrEqual(gauge.max);
      });
      expect(instructions.size).toBeGreaterThan(0);
      for (const instruction of instructions) expect(instruction).toMatch(/^[^{}]{8,}$/);
    },
  );

  test.for(STAGES.map((stage) => [stage.id, stage] as const))('stage %i shows clean work', ([id, stage]) => {
    const run = runWithExpert(stage, mode, SAE_PATTERN);
    expect(run.status).toBe('passed');
    const handling = new Set(['impact', 'stall']);
    expect(run.mistakes.filter((mistake) => id < 9 || !handling.has(mistake))).toEqual([]);
  });

  test('fill every bucket with a layer of the right depth', () => {
    for (const mode of ['watch', 'practise', 'test'] as const) {
      const { mistakes } = runWithExpert(stageById(9), mode, SAE_PATTERN);
      expect(mistakes).not.toContain('underfilled');
      expect(mistakes).not.toContain('tooShallow');
      expect(mistakes).not.toContain('tooDeep');
    }
  });

  test('are short enough to watch', () => {
    for (const stage of STAGES.filter(({ id }) => id < 12)) {
      expect(runWithExpert(stage, mode, SAE_PATTERN).observation.time, `stage ${stage.id}`).toBeLessThan(60);
    }
  });
});
