import { describe, expect, test } from 'vitest';
import { ENGLISH } from '#content/en.ts';
import { STAGES } from '#content/stages.ts';
import { type ControlPattern, ISO_PATTERN, SAE_PATTERN } from '#domain/controls/pattern.ts';
import type { RunMode } from '#domain/exercises/stage-run.ts';
import { taskText } from '#presentation/ui/format.ts';
import { runWithExpert } from './support.ts';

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

  test('are short enough to watch', () => {
    for (const stage of STAGES.filter(({ id }) => id < 12)) {
      expect(runWithExpert(stage, mode, SAE_PATTERN).observation.time, `stage ${stage.id}`).toBeLessThan(60);
    }
  });
});
