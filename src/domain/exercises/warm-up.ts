import { pick, type Random } from '#shared/random.ts';
import {
  type Commands,
  MACHINE_FUNCTIONS,
  MOVEMENT_NAMES,
  type Movement,
  movementOf,
} from '../controls/movements.ts';
import { TICK } from '../worksite/observation.ts';

const PUSHED = 0.3;
const RELEASED = 0.05;

/** Calls out movements against the clock. The player answers by pushing the right stick the right way. */
export class WarmUp {
  readonly #random: Random;
  #secondsLeft: number;
  #call: Movement;
  #isWaitingForRelease = false;
  #right = 0;
  #wrong = 0;

  constructor(random: Random, seconds = 20) {
    this.#random = random;
    this.#secondsLeft = seconds;
    this.#call = pick(MOVEMENT_NAMES, random);
  }

  get call(): Movement {
    return this.#call;
  }

  get isWaitingForRelease(): boolean {
    return this.#isWaitingForRelease;
  }

  get secondsLeft(): number {
    return Math.max(0, this.#secondsLeft);
  }

  get right(): number {
    return this.#right;
  }

  get wrong(): number {
    return this.#wrong;
  }

  get isDone(): boolean {
    return this.#secondsLeft <= 0;
  }

  /** Handles one TICK. Returns the answer when a stick was pushed. */
  update(commands: Commands): 'right' | 'wrong' | null {
    if (this.isDone) return null;
    this.#secondsLeft -= TICK;
    const strongest = MACHINE_FUNCTIONS.reduce((a, b) =>
      Math.abs(commands[b]) > Math.abs(commands[a]) ? b : a,
    );
    const push = commands[strongest];
    if (this.#isWaitingForRelease) {
      if (Math.abs(push) < RELEASED) this.#nextCall();
      return null;
    }
    if (Math.abs(push) < PUSHED) return null;
    this.#isWaitingForRelease = true;
    const isRight = movementOf(strongest, push) === this.#call;
    if (isRight) this.#right += 1;
    else this.#wrong += 1;
    return isRight ? 'right' : 'wrong';
  }

  #nextCall(): void {
    this.#isWaitingForRelease = false;
    this.#call = pick(
      MOVEMENT_NAMES.filter((name) => name !== this.#call),
      this.#random,
    );
  }
}
