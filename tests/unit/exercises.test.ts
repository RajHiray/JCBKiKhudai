import { describe, expect, test } from 'vitest';
import { type Commands, NO_COMMANDS } from '#domain/controls/movements.ts';
import type { Mistake } from '#domain/exercises/exercise.ts';
import { SETUP_STEPS } from '#domain/exercises/procedure.ts';
import { type StageDefinition, StageRun } from '#domain/exercises/stage-run.ts';
import { expertFor } from '#domain/experts/expert.ts';
import { TICK } from '#domain/worksite/observation.ts';
import { seededRandom } from '#shared/random.ts';
import { poseAt, stageById } from './support.ts';

const start = (stage: StageDefinition, mode: 'test' | 'practise' = 'test'): StageRun =>
  new StageRun(stage, mode, seededRandom(3));

/** Holds commands and returns the mistakes made meanwhile. */
const press = (run: StageRun, commands: Partial<Commands>, seconds: number): Mistake[] => {
  const mistakes: Mistake[] = [];
  for (let tick = 0; tick < seconds / TICK; tick += 1) {
    mistakes.push(...run.step({ ...NO_COMMANDS, ...commands }));
  }
  return mistakes;
};

describe('stopping at a marker', () => {
  test('counts a stop inside the zone', () => {
    const run = start(stageById(1));
    press(run, { boom: 0.5 }, 0.9);
    press(run, {}, 3);
    expect(run.exercise.progress.done).toBe(1);
  });

  test('going past the marker does not count, even after coming back', () => {
    const run = start(stageById(1));
    expect(press(run, { boom: 0.6 }, 1.5)).toContain('late');
    press(run, { boom: -0.3 }, 0.6);
    press(run, {}, 3);
    expect(run.exercise.progress.done).toBe(0);
  });

  test('a test ends after too many mistakes and practice does not', () => {
    const waveAbout = (run: StageRun): void => {
      for (let round = 0; round < 12; round += 1) press(run, { boom: round % 2 ? -0.7 : 0.7 }, 1.6);
    };
    const exam = start(stageById(1));
    waveAbout(exam);
    expect(exam.result).toMatchObject({ isPassed: false });
    expect(exam.result?.score.points).toBeLessThan(70);
    expect(exam.result?.score.stars).toBe(0);

    const practice = start(stageById(1), 'practise');
    waveAbout(practice);
    expect(practice.status).toBe('running');
  });
});

describe('a person in the swing area', () => {
  const swingUntilSomeoneAppears = (): StageRun => {
    const run = start(stageById(4));
    const expert = expertFor(run.exercise);
    while (run.exercise.task.key !== 'stopForPerson') run.step(expert(run.observation));
    return run;
  };

  test('stopping at once keeps the test going', () => {
    const run = swingUntilSomeoneAppears();
    expect(press(run, {}, 4)).toEqual([]);
    expect(run.status).toBe('running');
    expect(run.exercise.task.key).not.toBe('stopForPerson');
  });

  test('swinging on ends it, whatever the score so far', () => {
    const run = swingUntilSomeoneAppears();
    press(run, { swing: run.observation.velocity.swing > 0 ? 0.3 : -0.3 }, 2.5);
    expect(run.result).toMatchObject({ isPassed: false, fixNext: { mistake: 'personInDanger' } });
  });
});

test('leaving the line starts the drill again', () => {
  const run = start(stageById(6));
  const expert = expertFor(run.exercise);
  while (run.exercise.task.key !== 'follow.line') run.step(expert(run.observation));
  for (let tick = 0; tick < 40; tick += 1) run.step(expert(run.observation));
  expect(press(run, { boom: 0.6 }, 1)).toContain('offLine');
  expect(run.exercise.task.key).toBe('goToStart');
});

describe('touching marks', () => {
  const stage = stageById(8);

  test('landing at the wrong angle restarts the row', () => {
    const run = start(stage);
    const expert = expertFor(run.exercise);
    while (run.exercise.progress.done < 2) run.step(expert(run.observation));
    press(run, { boom: 0.4 }, 0.6);
    press(run, { bucket: 0.8 }, 0.6);
    const mistakes = press(run, { boom: -0.4 }, 2);
    expect(mistakes.some((mistake) => mistake === 'wrongAngle' || mistake === 'flatBottom')).toBe(true);
    expect(run.exercise.progress.done).toBe(0);
  });

  test('landing beside the mark is not counted', () => {
    const run = start({ ...stage, start: poseAt({ reach: 3.7, height: 0.5, attackAngle: 45, swing: 0 }) });
    expect(press(run, { boom: -0.2 }, 3)).toContain('offMark');
  });
});

test('dumping beside the trench is a mistake', () => {
  const stage = stageById(10);
  const near = { swing: 14, reach: 3.4, radius: 1 };
  const run = start(stage, 'practise');
  const misled = start({
    ...stage,
    exercise: { ...stage.exercise, pile: near } as StageDefinition['exercise'],
  });
  const expert = expertFor(misled.exercise);
  const mistakes: Mistake[] = [];
  while (run.observation.time < 60 && mistakes.length === 0) {
    mistakes.push(...run.step(expert(run.observation)).filter((mistake) => mistake === 'nearEdge'));
  }
  expect(mistakes).toEqual(['nearEdge']);
  expect(run.exercise.progress.done).toBe(0);
});

test('setup steps only count in the right order', () => {
  const answerExpected = (run: StageRun): void => {
    const expected = run.exercise.procedure?.expected;
    if (expected) run.answer(expected);
  };
  const run = start(stageById(0));
  while (run.exercise.procedure?.kind === 'parts') answerExpected(run);
  expect(run.answer(SETUP_STEPS[2])).toBe(false);
  expect(run.exercise.procedure?.completed).toEqual([]);
  for (const step of SETUP_STEPS) expect(run.answer(step)).toBe(true);
  expect(run.result).toMatchObject({ isPassed: true, fixNext: { mistake: 'wrongStep', count: 1 } });
  expect(run.result?.score.points).toBeLessThan(100);
});

test('giving up ends the run without a pass', () => {
  const run = start(stageById(1));
  run.giveUp();
  expect(run.result).toMatchObject({ isPassed: false, score: { points: 0, stars: 0 } });
});
