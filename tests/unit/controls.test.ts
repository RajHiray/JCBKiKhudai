import { describe, expect, test } from 'vitest';
import { MOVEMENT_NAMES, MOVEMENTS, type Movement } from '#domain/controls/movements.ts';
import {
  CENTRED_STICKS,
  type ControlPattern,
  commandsFromSticks,
  findConflicts,
  ISO_PATTERN,
  SAE_PATTERN,
  type StickDirection,
  type StickSide,
  type Sticks,
  stickMoveFor,
  sticksFromCommands,
} from '#domain/controls/pattern.ts';

/** The table in section 1 of PLAN.md. */
const PLAN_TABLE: Record<Movement, { sae: string; iso: string }> = {
  boomUp: { sae: 'left back', iso: 'right back' },
  boomDown: { sae: 'left forward', iso: 'right forward' },
  dipperOut: { sae: 'right forward', iso: 'left forward' },
  dipperIn: { sae: 'right back', iso: 'left back' },
  bucketCurl: { sae: 'right left', iso: 'right left' },
  bucketUncurl: { sae: 'right right', iso: 'right right' },
  swingLeft: { sae: 'left left', iso: 'left left' },
  swingRight: { sae: 'left right', iso: 'left right' },
};

const PUSH: Record<StickDirection, { x: number; y: number }> = {
  forward: { x: 0, y: 1 },
  back: { x: 0, y: -1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const push = (move: string): Sticks => {
  const [side, direction] = move.split(' ') as [StickSide, StickDirection];
  return { ...CENTRED_STICKS, [side]: PUSH[direction] };
};

describe.for([
  ['sae', SAE_PATTERN],
  ['iso', ISO_PATTERN],
] as const)('%s pattern', ([name, pattern]) => {
  test.for(MOVEMENT_NAMES)('%s follows the plan', (movement) => {
    const move = PLAN_TABLE[movement][name];
    const { side, direction } = stickMoveFor(pattern, movement);
    expect(`${side} ${direction}`).toBe(move);

    const { function: moved, sign } = MOVEMENTS[movement];
    const expected = { boom: 0, dipper: 0, bucket: 0, swing: 0, [moved]: sign };
    expect(commandsFromSticks(push(move), pattern)).toEqual(expected);
  });
});

test('a diagonal push works two functions at once', () => {
  const sticks: Sticks = { ...CENTRED_STICKS, right: { x: -0.7, y: -0.7 } };
  const commands = commandsFromSticks(sticks, SAE_PATTERN);
  expect(commands.dipper).toBeLessThan(0);
  expect(commands.bucket).toBeGreaterThan(0);
  expect(commands.boom).toBe(0);
});

test('a resting thumb does nothing and small pushes are gentle', () => {
  const pushed = (y: number) =>
    commandsFromSticks({ ...CENTRED_STICKS, left: { x: 0, y } }, SAE_PATTERN).boom;
  expect(pushed(-0.05)).toBe(0);
  expect(pushed(-0.5)).toBeGreaterThan(0);
  expect(pushed(-0.5)).toBeLessThan(0.4);
});

test('shown stick positions give back the same commands', () => {
  const commands = { boom: 0.3, dipper: -0.8, bucket: 1, swing: -0.1 };
  const again = commandsFromSticks(sticksFromCommands(commands, ISO_PATTERN), ISO_PATTERN);
  for (const [name, value] of Object.entries(commands)) {
    expect(again[name as keyof typeof again]).toBeCloseTo(value, 6);
  }
});

test('two functions on the same stick axis are reported', () => {
  expect(findConflicts(SAE_PATTERN)).toEqual([]);
  expect(findConflicts(ISO_PATTERN)).toEqual([]);
  const clash: ControlPattern = { ...SAE_PATTERN, dipper: { side: 'left', direction: 'forward' } };
  expect(findConflicts(clash)).toEqual(['boom', 'dipper']);
});
