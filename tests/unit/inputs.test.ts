import { expect, test } from 'vitest';
import type { StickSource } from '#application/ports.ts';
import { GamepadSticks } from '#infrastructure/gamepad-sticks.ts';
import { KeyboardSticks } from '#infrastructure/keyboard-sticks.ts';

const pushOf = (source: StickSource): number => {
  const { left, right } = source.read(1);
  return Math.hypot(left.x, left.y, right.x, right.y);
};

test('a key let go while Cmd is held does not leave the stick pushed', () => {
  const page = new EventTarget();
  const keyboard = new KeyboardSticks(page as Window);
  const send = (type: 'keydown' | 'keyup', code: string, key: string, metaKey = false): void => {
    page.dispatchEvent(Object.assign(new Event(type), { code, key, metaKey, shiftKey: false }));
  };
  keyboard.setActive(true);
  send('keydown', 'KeyS', 's');
  expect(pushOf(keyboard)).toBeGreaterThan(0.5);
  send('keydown', 'MetaLeft', 'Meta', true);
  // A Mac does not report that S was let go.
  send('keyup', 'MetaLeft', 'Meta');
  expect(pushOf(keyboard)).toBe(0);
});

test('only gamepads with a known layout are used, because others can push a stick by themselves', () => {
  const pad = { connected: true, axes: [0, 0, -1, 0] };
  const read = (mapping: string): number => {
    const sticks = new GamepadSticks({ getGamepads: () => [{ ...pad, mapping }] } as unknown as Navigator);
    sticks.setActive(true);
    return pushOf(sticks);
  };
  expect(read('standard')).toBe(1);
  expect(read('')).toBe(0);
});
