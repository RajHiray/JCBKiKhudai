export const MACHINE_FUNCTIONS = ['boom', 'dipper', 'bucket', 'swing'] as const;
export type MachineFunction = (typeof MACHINE_FUNCTIONS)[number];

/** Requested speed per function, -1..1. Positive is boom up, dipper out, bucket curl and swing right. */
export type Commands = Readonly<Record<MachineFunction, number>>;

export const NO_COMMANDS: Commands = { boom: 0, dipper: 0, bucket: 0, swing: 0 };

interface MovementDefinition {
  readonly function: MachineFunction;
  readonly sign: 1 | -1;
}

export const MOVEMENTS = {
  boomUp: { function: 'boom', sign: 1 },
  boomDown: { function: 'boom', sign: -1 },
  dipperOut: { function: 'dipper', sign: 1 },
  dipperIn: { function: 'dipper', sign: -1 },
  bucketCurl: { function: 'bucket', sign: 1 },
  bucketUncurl: { function: 'bucket', sign: -1 },
  swingLeft: { function: 'swing', sign: -1 },
  swingRight: { function: 'swing', sign: 1 },
} as const satisfies Record<string, MovementDefinition>;

export type Movement = keyof typeof MOVEMENTS;

export const MOVEMENT_NAMES = Object.keys(MOVEMENTS) as Movement[];

export const movementOf = (machineFunction: MachineFunction, sign: number): Movement => {
  const found = MOVEMENT_NAMES.find(
    (name) => MOVEMENTS[name].function === machineFunction && MOVEMENTS[name].sign === Math.sign(sign),
  );
  if (!found) throw new Error(`No movement for ${machineFunction} with sign ${sign}`);
  return found;
};
