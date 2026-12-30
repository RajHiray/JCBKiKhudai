import { type Commands, MACHINE_FUNCTIONS, NO_COMMANDS } from '#domain/controls/movements.ts';
import {
  CENTRED_STICKS,
  type ControlPattern,
  commandsFromSticks,
  type Sticks,
  sticksFromCommands,
} from '#domain/controls/pattern.ts';
import type { Mistake } from '#domain/exercises/exercise.ts';
import { type RunMode, type StageDefinition, StageRun } from '#domain/exercises/stage-run.ts';
import { expertFor } from '#domain/experts/expert.ts';
import type { Expert } from '#domain/experts/steering.ts';
import { MACHINE } from '#domain/machine/spec.ts';
import { TICK } from '#domain/worksite/observation.ts';
import type { Random } from '#shared/random.ts';

export interface PlaySessionOptions {
  readonly stage: StageDefinition;
  readonly mode: RunMode;
  readonly pattern: ControlPattern;
  readonly random: Random;
}

/** After a long gap, such as a hidden tab, the game continues instead of catching up. */
const LONGEST_CATCH_UP = 0.1;

/** Runs one attempt at a stage in real time. */
export class PlaySession {
  readonly run: StageRun;
  readonly #pattern: ControlPattern;
  readonly #expert: Expert | null;
  #sticks: Sticks = CENTRED_STICKS;
  #advice: Commands = NO_COMMANDS;
  #owed = 0;
  #isPaused = false;

  constructor({ stage, mode, pattern, random }: PlaySessionOptions) {
    this.run = new StageRun(stage, mode, random);
    this.#pattern = pattern;
    this.#expert = mode === 'watch' || mode === 'practise' ? expertFor(this.run.exercise) : null;
  }

  get isPaused(): boolean {
    return this.#isPaused;
  }

  pause(): void {
    this.#isPaused = true;
  }

  resume(): void {
    this.#isPaused = false;
  }

  /** The sticks moving the arm now. In a demonstration these are the expert's. */
  get sticks(): Sticks {
    return this.#sticks;
  }

  /** Where an expert would hold the sticks now, for hints in practice. */
  get advice(): Sticks {
    return sticksFromCommands(this.#advice, this.#pattern);
  }

  /** How hard the hydraulics are working, 0..1. */
  get effort(): number {
    const { velocity, speedScale } = this.run.observation;
    const shares = MACHINE_FUNCTIONS.map(
      (joint) => Math.abs(velocity[joint]) / (MACHINE.joints[joint].speed * speedScale),
    );
    return Math.min(1, Math.max(...shares));
  }

  /** Moves the game on and returns the mistakes made meanwhile. */
  advance(seconds: number, playerSticks: Sticks): readonly Mistake[] {
    if (this.#isPaused || this.run.exercise.procedure || this.run.status !== 'running') return [];
    const mistakes: Mistake[] = [];
    this.#owed += Math.min(seconds, LONGEST_CATCH_UP);
    while (this.#owed >= TICK && this.run.status === 'running') {
      this.#owed -= TICK;
      this.#advice = this.#expert?.(this.run.observation) ?? NO_COMMANDS;
      this.#sticks =
        this.run.mode === 'watch' ? sticksFromCommands(this.#advice, this.#pattern) : playerSticks;
      mistakes.push(...this.run.step(commandsFromSticks(this.#sticks, this.#pattern)));
    }
    return mistakes;
  }
}
