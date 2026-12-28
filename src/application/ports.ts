import type { Sticks } from '#domain/controls/pattern.ts';

/*
 * What the application needs from the outside world. The infrastructure layer supplies the browser versions and
 * tests supply simple ones.
 */

/** Keeps small pieces of text between visits. */
export interface KeyValueStore {
  read(key: string): string | null;
  write(key: string, value: string): void;
}

export type InputKind = 'gamepad' | 'keyboard' | 'touch';

/** A pair of sticks the player can hold. */
export interface StickSource {
  readonly kind: InputKind;
  /** Sticks are only read while a screen uses them, so keys keep their normal job elsewhere. */
  setActive(isActive: boolean): void;
  /** Current stick positions. `seconds` is the time since the last call. */
  read(seconds: number): Sticks;
}

export type SoundEffect = 'right' | 'wrong' | 'danger' | 'passed';

export interface SoundPlayer {
  /** 0..1. */
  setVolume(volume: number): void;
  /** Runs the engine sound. `effort` is how hard the hydraulics work, 0..1. */
  runEngine(effort: number): void;
  stopEngine(): void;
  play(effect: SoundEffect): void;
}
