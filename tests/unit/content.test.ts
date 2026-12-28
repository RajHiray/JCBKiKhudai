import { describe, expect, test } from 'vitest';
import { ENGLISH } from '#content/en.ts';
import { LESSON_MOVEMENTS } from '#content/lessons.ts';
import { FREE_DIG, STAGES } from '#content/stages.ts';
import { StageRun } from '#domain/exercises/stage-run.ts';
import { clockText, fill, progressText, timesText } from '#presentation/ui/format.ts';
import { fromHash, type Route, toHash } from '#presentation/ui/routes.ts';
import { seededRandom } from '#shared/random.ts';

describe('content', () => {
  test('every stage has a lesson, and practice stages say which movements they teach', () => {
    for (const { id, exercise } of STAGES) {
      expect(ENGLISH.lessons[id]?.steps.length, `stage ${id}`).toBeGreaterThan(0);
      const teachesMoves = exercise.kind !== 'setup' && exercise.kind !== 'job';
      expect((LESSON_MOVEMENTS[id]?.length ?? 0) > 0, `stage ${id}`).toBe(teachesMoves);
    }
  });

  test('lessons never name a stick, because that depends on the machine', () => {
    for (const lesson of Object.values(ENGLISH.lessons)) {
      expect(JSON.stringify(lesson)).not.toMatch(/\b(left|right) (stick|joystick)\b/i);
    }
  });
});

describe('wording', () => {
  test('fills in values and keeps unknown places visible', () => {
    expect(fill('{done} of {total} {unknown}', { done: 2, total: 5 })).toBe('2 of 5 {unknown}');
    expect(timesText(ENGLISH, 1)).toBe('once');
    expect(timesText(ENGLISH, 3)).toBe('3 times');
    expect(clockText(125.9)).toBe('2:05');
    expect(progressText(ENGLISH, { done: 42, total: 100, unit: 'percent' })).toBe('42%');
    expect(progressText(ENGLISH, { done: 2, total: 5, unit: 'count' })).toBe('2 / 5');
  });

  test('free digging counts buckets and never ends by itself', () => {
    const run = new StageRun(FREE_DIG, 'free', seededRandom(1));
    for (let tick = 0; tick < 600; tick += 1) run.step({ boom: -0.3, dipper: 0, bucket: 0, swing: 0 });
    expect(run.status).toBe('running');
    expect(progressText(ENGLISH, run.exercise.progress)).toBe('Buckets: 0');
    run.giveUp();
    expect(run.result?.score.points).toBe(0);
  });
});

describe('page addresses', () => {
  test.for<Route>([
    { name: 'controls' },
    { name: 'freeDig' },
    { name: 'lesson', stage: 12 },
    { name: 'warmUp', stage: 3 },
    { name: 'play', stage: 9, mode: 'practise' },
  ])('%o can be opened again from its address', (route) => {
    expect(fromHash(toHash(route))).toEqual(route);
  });

  test.for(['', '#/nowhere', '#/stage/x', '#/stage/3/free', '#/stage/-1'])('"%s" is not a page', (hash) => {
    expect(fromHash(hash)).toBeNull();
  });
});
