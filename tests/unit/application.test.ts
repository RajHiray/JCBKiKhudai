import { describe, expect, test } from 'vitest';
import { PlaySession } from '#application/play-session.ts';
import type { InputKind, KeyValueStore, StickSource } from '#application/ports.ts';
import { ProgressService } from '#application/progress.ts';
import { SettingsService } from '#application/settings.ts';
import { StickInput } from '#application/stick-input.ts';
import { MOVEMENTS } from '#domain/controls/movements.ts';
import { CENTRED_STICKS, SAE_PATTERN, type Sticks, sticksFromCommands } from '#domain/controls/pattern.ts';
import type { RunResult } from '#domain/exercises/stage-run.ts';
import { WarmUp } from '#domain/exercises/warm-up.ts';
import { TICK } from '#domain/worksite/observation.ts';
import { seededRandom } from '#shared/random.ts';
import { stageById } from './support.ts';

const memoryStore = (saved: Record<string, string> = {}): KeyValueStore => {
  const values = new Map(Object.entries(saved));
  return { read: (key) => values.get(key) ?? null, write: (key, value) => void values.set(key, value) };
};

describe('settings', () => {
  const SETTINGS_KEY = 'jcbkikhudai.settings';

  test('there is no control pattern until the player gives one', () => {
    expect(new SettingsService(memoryStore()).current.controls).toBeNull();
  });

  test('a confirmed pattern survives a restart', () => {
    const store = memoryStore();
    const controls = { name: 'sae', pattern: SAE_PATTERN, isConfirmed: true } as const;
    new SettingsService(store).update({ controls });
    expect(new SettingsService(store).current.controls).toEqual(controls);
  });

  test.for([
    ['broken text', '{'],
    ['an unknown pattern', JSON.stringify({ controls: { name: 'other', isConfirmed: true } })],
    [
      'a custom pattern with two functions on one axis',
      JSON.stringify({
        controls: {
          name: 'custom',
          pattern: { ...SAE_PATTERN, dipper: { side: 'left', direction: 'back' } },
          isConfirmed: true,
        },
      }),
    ],
  ])('%s makes the game ask again instead of guessing', ([, saved]) => {
    expect(new SettingsService(memoryStore({ [SETTINGS_KEY]: saved as string })).current.controls).toBeNull();
  });

  test('sizes outside the limits are corrected', () => {
    const saved = JSON.stringify({
      touchSticks: { show: 'sometimes', size: 5000, side: -10, bottom: 'low' },
    });
    const { touchSticks } = new SettingsService(memoryStore({ [SETTINGS_KEY]: saved })).current;
    expect(touchSticks).toEqual({ show: 'auto', size: 260, side: 24, bottom: 48 });
  });
});

describe('progress', () => {
  const OUTLINE = { stages: [0, 1, 2], freeDigAfter: 1 };
  const result = (points: number, stars: 0 | 1 | 2 | 3 = 1): RunResult => ({
    isPassed: points >= 70,
    score: { points, stars, categories: {} },
    seconds: 10,
    fixNext: null,
  });

  test('each pass opens the next stage and is remembered', () => {
    const store = memoryStore();
    const progress = new ProgressService(store, OUTLINE);
    expect([0, 1, 2].map((stage) => progress.isOpen(stage))).toEqual([true, false, false]);
    progress.record(0, result(60, 0));
    expect(progress.isOpen(1)).toBe(false);
    progress.record(0, result(75));
    progress.record(1, result(80));
    const again = new ProgressService(store, OUTLINE);
    expect([0, 1, 2].map((stage) => again.isOpen(stage))).toEqual([true, true, true]);
    expect(again.isFreeDigOpen).toBe(true);
    expect(again.next(2)).toBeNull();
  });

  test('only a better score replaces the best one', () => {
    const progress = new ProgressService(memoryStore(), OUTLINE);
    progress.record(0, result(90, 2));
    progress.record(0, result(72, 1));
    expect(progress.best(0)).toEqual({ points: 90, stars: 2 });
    progress.reset();
    expect(progress.best(0)).toBeNull();
  });

  test.for(['{', '{"0":{"points":70,"stars":4}}', '{"0":{"points":-1,"stars":1}}'])(
    'an impossible saved score is ignored: %s',
    (saved) => {
      const store = memoryStore({ 'jcbkikhudai.progress': saved });
      expect(new ProgressService(store, OUTLINE).best(0)).toBeNull();
    },
  );
});

describe('stick input', () => {
  const source = (kind: InputKind, sticks: Partial<Sticks>): StickSource => ({
    kind,
    setActive: () => {},
    read: () => ({ ...CENTRED_STICKS, ...sticks }),
  });

  test('two hands can use different inputs at the same time', () => {
    const input = new StickInput([
      source('keyboard', { left: { x: 0, y: 1 } }),
      source('touch', { right: { x: -0.5, y: 0 } }),
    ]);
    expect(input.read(TICK)).toEqual({ left: { x: 0, y: 1 }, right: { x: -0.5, y: 0 } });
    expect(input.lastUsed).toBe('touch');
  });

  test('a stick that drifts slightly does not count as use', () => {
    const input = new StickInput([source('gamepad', { left: { x: 0.04, y: 0 } })]);
    input.read(TICK);
    expect(input.lastUsed).toBeNull();
  });
});

describe('play session', () => {
  const session = (mode: 'watch' | 'practise' | 'test') =>
    new PlaySession({ stage: stageById(1), mode, pattern: SAE_PATTERN, random: seededRandom(1) });
  const BOOM_UP: Sticks = { ...CENTRED_STICKS, left: { x: 0, y: -1 } };

  test('the player moves the arm, except while watching', () => {
    const played = session('test');
    const watched = session('watch');
    for (let frame = 0; frame < 30; frame += 1) {
      played.advance(1 / 60, BOOM_UP);
      watched.advance(1 / 60, CENTRED_STICKS);
    }
    expect(played.run.observation.pose.boom).toBeGreaterThan(36);
    expect(watched.run.observation.pose.boom).toBeGreaterThan(36);
    expect(watched.sticks.left.y).toBeLessThan(0);
  });

  test('advice is only given in practice', () => {
    const coached = session('practise');
    const examined = session('test');
    for (let frame = 0; frame < 20; frame += 1) {
      coached.advance(1 / 60, CENTRED_STICKS);
      examined.advance(1 / 60, CENTRED_STICKS);
    }
    expect(coached.advice.left.y).toBeLessThan(0);
    expect(examined.advice).toEqual(CENTRED_STICKS);
  });

  test('nothing moves while paused, and a long gap is not caught up', () => {
    const played = session('test');
    played.pause();
    played.advance(1, BOOM_UP);
    expect(played.run.observation.time).toBe(0);
    played.resume();
    played.advance(30, BOOM_UP);
    expect(played.run.observation.time).toBeLessThan(0.2);
  });
});

test('warm-up scores the right push and waits for the sticks to return', () => {
  const warmUp = new WarmUp(seededRandom(5), 2);
  const push = () => {
    const { function: moved, sign } = MOVEMENTS[warmUp.call];
    return { boom: 0, dipper: 0, bucket: 0, swing: 0, [moved]: sign };
  };
  const still = { boom: 0, dipper: 0, bucket: 0, swing: 0 };
  const first = push();
  expect(warmUp.update(first)).toBe('right');
  expect(warmUp.update(first)).toBeNull();
  warmUp.update(still);
  const opposite = push();
  expect(
    warmUp.update({ ...opposite, [MOVEMENTS[warmUp.call].function]: -MOVEMENTS[warmUp.call].sign }),
  ).toBe('wrong');
  for (let tick = 0; tick < 2 / TICK + 1; tick += 1) warmUp.update(still);
  expect(warmUp).toMatchObject({ isDone: true, right: 1, wrong: 1 });
  expect(sticksFromCommands(still, SAE_PATTERN)).toEqual(CENTRED_STICKS);
});
