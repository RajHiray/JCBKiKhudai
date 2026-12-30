import { describe, expect, test } from 'vitest';
import { MovementRecord, PASS_POINTS, type ScoreInput, scoreRun } from '#domain/exercises/scoring.ts';
import { Worksite } from '#domain/worksite/worksite.ts';
import { hold, poseAt } from './support.ts';

const PERFECT: ScoreInput = {
  isPassed: true,
  progress: 1,
  accuracy: 1,
  digging: 1,
  movement: { movingSeconds: 60, coordination: 1 },
  mistakes: [],
  seconds: 50,
  parSeconds: 60,
  weights: { accuracy: 0.4, smoothness: 0.2, coordination: 0.2, digging: 0.1, safety: 0.1 },
};

describe('score', () => {
  test('perfect work earns everything and just passing earns the pass mark', () => {
    expect(scoreRun(PERFECT)).toMatchObject({ points: 100, stars: 3 });
    const barely = scoreRun({
      ...PERFECT,
      accuracy: 0,
      digging: 0,
      movement: { movingSeconds: 60, coordination: 0 },
      mistakes: [...Array(12).fill('jerk'), ...Array(4).fill('sideLoad')],
    });
    expect(barely).toMatchObject({ points: PASS_POINTS, stars: 1 });
  });

  test('without a pass the score stays below the pass mark', () => {
    expect(scoreRun({ ...PERFECT, isPassed: false })).toMatchObject({ points: PASS_POINTS - 1, stars: 0 });
    expect(scoreRun({ ...PERFECT, isPassed: false, progress: 0.5 }).points).toBe(35);
  });

  test('only the categories that a stage scores are counted and shown', () => {
    const slow = { ...PERFECT, seconds: 600 };
    expect(scoreRun(slow).categories.time).toBeUndefined();
    expect(scoreRun(slow).points).toBe(100);
    const timed = scoreRun({ ...slow, weights: { ...PERFECT.weights, time: 0.5 } });
    expect(timed.categories.time).toBeCloseTo(0.1);
    expect(timed.points).toBeLessThan(95);
  });

  test('one serious mistake takes away all safety points', () => {
    expect(scoreRun({ ...PERFECT, mistakes: ['undermining'] }).categories.safety).toBe(0);
    expect(scoreRun({ ...PERFECT, mistakes: ['nearEdge'] }).categories.safety).toBe(0.75);
  });
});

test('moving two parts at once counts as coordination and one after the other does not', () => {
  const coordinationOf = (moves: readonly Parameters<typeof hold>[1][]): number => {
    const site = new Worksite({ start: poseAt({ reach: 3.4, height: 1.2, attackAngle: 30, swing: 0 }) });
    const record = new MovementRecord();
    for (const move of moves) {
      for (let tick = 0; tick < 60; tick += 1) record.update(hold(site, move, 1 / 60));
    }
    return record.coordination;
  };
  expect(coordinationOf([{ boom: 0.4, swing: 0.4 }])).toBe(1);
  expect(coordinationOf([{ boom: 0.4 }, {}, { swing: 0.4 }])).toBe(0);
});
