import { pick, type Random, shuffled } from '#shared/random.ts';

export const MACHINE_PARTS = [
  'boom',
  'dipper',
  'bucket',
  'teeth',
  'stabilisers',
  'frontBucket',
  'leftStick',
  'rightStick',
] as const;
export type MachinePart = (typeof MACHINE_PARTS)[number];

/** Before digging, in order. */
export const SETUP_STEPS = [
  'checkArea',
  'brakeAndNeutral',
  'lowerFrontBucket',
  'lowerStabilisers',
  'turnSeat',
  'enableSticks',
] as const;

/** After digging, in order. The bucket is already on the ground. */
export const PARKING_STEPS = [
  'disableSticks',
  'keepBrakeOn',
  'stopEngine',
  'waitForStop',
  'removeKey',
] as const;

export type ProcedureKind = 'parts' | 'setup' | 'parking';
export type ProcedureOption = MachinePart | (typeof SETUP_STEPS)[number] | (typeof PARKING_STEPS)[number];

const PART_CHOICES = 4;

/** Questions the player answers by choosing. Wrong answers are counted and can be tried again. */
export class Procedure {
  readonly kind: ProcedureKind;
  readonly #answers: readonly ProcedureOption[];
  readonly #random: Random;
  #position = 0;
  #options: readonly ProcedureOption[] = [];
  #mistakes = 0;

  constructor(kind: ProcedureKind, random: Random) {
    this.kind = kind;
    this.#random = random;
    this.#answers = { parts: shuffled(MACHINE_PARTS, random), setup: SETUP_STEPS, parking: PARKING_STEPS }[
      kind
    ];
    this.#options = this.#nextOptions();
  }

  get isDone(): boolean {
    return this.#position >= this.#answers.length;
  }

  /** The right answer to the current question, or null when finished. */
  get expected(): ProcedureOption | null {
    return this.#answers[this.#position] ?? null;
  }

  /** The part being asked about, or null for other questions. */
  get part(): MachinePart | null {
    return MACHINE_PARTS.find((part) => part === this.expected) ?? null;
  }

  get options(): readonly ProcedureOption[] {
    return this.#options;
  }

  get completed(): readonly ProcedureOption[] {
    return this.#answers.slice(0, this.#position);
  }

  get total(): number {
    return this.#answers.length;
  }

  get mistakes(): number {
    return this.#mistakes;
  }

  choose(option: ProcedureOption): boolean {
    if (this.isDone) return false;
    if (option !== this.expected) {
      this.#mistakes += 1;
      return false;
    }
    this.#position += 1;
    this.#options = this.#nextOptions();
    return true;
  }

  #nextOptions(): readonly ProcedureOption[] {
    const { expected } = this;
    if (expected === null) return [];
    if (this.kind !== 'parts') {
      const remaining = this.#answers.slice(this.#position);
      return this.#options.length > 0
        ? this.#options.filter((option) => remaining.includes(option))
        : shuffled(remaining, this.#random);
    }
    const options: ProcedureOption[] = [expected];
    while (options.length < PART_CHOICES) {
      const part = pick(MACHINE_PARTS, this.#random);
      if (!options.includes(part)) options.push(part);
    }
    return shuffled(options, this.#random);
  }
}
