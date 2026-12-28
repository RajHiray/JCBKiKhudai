import { clamp } from '#shared/math.ts';
import {
  type Commands,
  MACHINE_FUNCTIONS,
  type MachineFunction,
  MOVEMENT_NAMES,
  MOVEMENTS,
  type Movement,
} from './movements.ts';

export const STICK_SIDES = ['left', 'right'] as const;
export type StickSide = (typeof STICK_SIDES)[number];

export const STICK_DIRECTIONS = ['forward', 'back', 'left', 'right'] as const;
export type StickDirection = (typeof STICK_DIRECTIONS)[number];

/** Stick travel from the operator's seat, -1..1. `x` is to the right and `y` is away from the operator. */
export interface StickPosition {
  readonly x: number;
  readonly y: number;
}

export type Sticks = Readonly<Record<StickSide, StickPosition>>;

export const CENTRED_STICKS: Sticks = { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } };

export interface StickMove {
  readonly side: StickSide;
  readonly direction: StickDirection;
}

/** The stick move that gives each function's positive movement. The opposite move reverses it. */
export type ControlPattern = Readonly<Record<MachineFunction, StickMove>>;

/** Backhoe style: the left stick raises the boom. */
export const SAE_PATTERN: ControlPattern = {
  boom: { side: 'left', direction: 'back' },
  dipper: { side: 'right', direction: 'forward' },
  bucket: { side: 'right', direction: 'left' },
  swing: { side: 'left', direction: 'right' },
};

/** Excavator style: the right stick raises the boom. */
export const ISO_PATTERN: ControlPattern = {
  ...SAE_PATTERN,
  boom: { side: 'right', direction: 'back' },
  dipper: { side: 'left', direction: 'forward' },
};

const DIRECTION_AXES = {
  forward: { axis: 'y', sign: 1, opposite: 'back' },
  back: { axis: 'y', sign: -1, opposite: 'forward' },
  right: { axis: 'x', sign: 1, opposite: 'left' },
  left: { axis: 'x', sign: -1, opposite: 'right' },
} as const satisfies Record<StickDirection, { axis: 'x' | 'y'; sign: 1 | -1; opposite: StickDirection }>;

export const stickMoveFor = (pattern: ControlPattern, movement: Movement): StickMove => {
  const { function: machineFunction, sign } = MOVEMENTS[movement];
  const { side, direction } = pattern[machineFunction];
  return { side, direction: sign === 1 ? direction : DIRECTION_AXES[direction].opposite };
};

/** What a stick move does, or null when the pattern does not use it. */
export const movementFor = (pattern: ControlPattern, { side, direction }: StickMove): Movement | null =>
  MOVEMENT_NAMES.find((movement) => {
    const move = stickMoveFor(pattern, movement);
    return move.side === side && move.direction === direction;
  }) ?? null;

const sameAxis = (a: StickMove, b: StickMove): boolean =>
  a.side === b.side && DIRECTION_AXES[a.direction].axis === DIRECTION_AXES[b.direction].axis;

/** Functions that share a stick axis with another function, which would make both unusable. */
export const findConflicts = (pattern: ControlPattern): MachineFunction[] =>
  MACHINE_FUNCTIONS.filter((one) =>
    MACHINE_FUNCTIONS.some((other) => other !== one && sameAxis(pattern[one], pattern[other])),
  );

const DEAD_ZONE = 0.06;
const RESPONSE_POWER = 1.5;

/** Ignores tiny stick movement, then keeps small movements slow and makes bigger ones faster. */
const speedFromTravel = (travel: number): number => {
  const size = clamp((Math.abs(travel) - DEAD_ZONE) / (1 - DEAD_ZONE), 0, 1);
  return size === 0 ? 0 : Math.sign(travel) * size ** RESPONSE_POWER;
};

const travelFromSpeed = (speed: number): number =>
  speed === 0
    ? 0
    : Math.sign(speed) * (Math.abs(speed) ** (1 / RESPONSE_POWER) * (1 - DEAD_ZONE) + DEAD_ZONE);

export const commandsFromSticks = (sticks: Sticks, pattern: ControlPattern): Commands => {
  const commandFor = (machineFunction: MachineFunction): number => {
    const { side, direction } = pattern[machineFunction];
    const { axis, sign } = DIRECTION_AXES[direction];
    return speedFromTravel(sticks[side][axis] * sign);
  };
  return {
    boom: commandFor('boom'),
    dipper: commandFor('dipper'),
    bucket: commandFor('bucket'),
    swing: commandFor('swing'),
  };
};

/** The stick positions an operator would hold to give these commands. */
export const sticksFromCommands = (commands: Commands, pattern: ControlPattern): Sticks => {
  const sticks = { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } };
  for (const machineFunction of MACHINE_FUNCTIONS) {
    if (commands[machineFunction] === 0) continue;
    const { side, direction } = pattern[machineFunction];
    const { axis, sign } = DIRECTION_AXES[direction];
    sticks[side][axis] = travelFromSpeed(clamp(commands[machineFunction], -1, 1)) * sign;
  }
  return sticks;
};
