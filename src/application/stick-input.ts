import { CENTRED_STICKS, STICK_SIDES, type StickPosition, type Sticks } from '#domain/controls/pattern.ts';
import type { InputKind, StickSource } from './ports.ts';

const IN_USE = 0.1;

const further = (a: number, b: number): number => (Math.abs(b) > Math.abs(a) ? b : a);

const isInUse = ({ left, right }: Sticks): boolean =>
  [left.x, left.y, right.x, right.y].some((travel) => Math.abs(travel) > IN_USE);

/** Reads every input at once, so the player can switch between them at any time. */
export class StickInput {
  readonly #sources: readonly StickSource[];
  #lastUsed: InputKind | null = null;

  constructor(sources: readonly StickSource[]) {
    this.#sources = sources;
  }

  /** The kind of input the player used last, or null before the first use. */
  get lastUsed(): InputKind | null {
    return this.#lastUsed;
  }

  /** Remembers an input the player reached for, even if no stick has moved yet. */
  noteUse(kind: InputKind): void {
    this.#lastUsed = kind;
  }

  setActive(isActive: boolean): void {
    for (const source of this.#sources) source.setActive(isActive);
  }

  /** The furthest push on each stick, whichever input it came from. */
  read(seconds: number): Sticks {
    let combined = CENTRED_STICKS;
    for (const source of this.#sources) {
      const sticks = source.read(seconds);
      if (isInUse(sticks)) this.#lastUsed = source.kind;
      const merge = (side: 'left' | 'right'): StickPosition => ({
        x: further(combined[side].x, sticks[side].x),
        y: further(combined[side].y, sticks[side].y),
      });
      const [left, right] = STICK_SIDES.map(merge) as [StickPosition, StickPosition];
      combined = { left, right };
    }
    return combined;
  }
}
