import type { StickSource } from '#application/ports.ts';
import type { StickSide, Sticks } from '#domain/controls/pattern.ts';
import { approach } from '#shared/math.ts';

interface KeyBinding {
  readonly side: StickSide;
  readonly axis: 'x' | 'y';
  readonly sign: 1 | -1;
}

const BINDINGS: Readonly<Record<string, KeyBinding>> = {
  KeyW: { side: 'left', axis: 'y', sign: 1 },
  KeyS: { side: 'left', axis: 'y', sign: -1 },
  KeyA: { side: 'left', axis: 'x', sign: -1 },
  KeyD: { side: 'left', axis: 'x', sign: 1 },
  ArrowUp: { side: 'right', axis: 'y', sign: 1 },
  ArrowDown: { side: 'right', axis: 'y', sign: -1 },
  ArrowLeft: { side: 'right', axis: 'x', sign: -1 },
  ArrowRight: { side: 'right', axis: 'x', sign: 1 },
};

/** Keys are only on or off, so the stick is moved gradually. Travel per second. */
const PUSH_RATE = 0.9;
const RELEASE_RATE = 2.2;
const HALF_TRAVEL = 0.55;

/** W A S D and the arrow keys as two sticks. Holding Shift keeps the sticks at half travel. */
export class KeyboardSticks implements StickSource {
  readonly kind = 'keyboard';
  readonly #pressed = new Set<string>();
  readonly #sticks = { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } };
  #isHalf = false;
  #isActive = false;

  constructor(target: Window) {
    target.addEventListener('keydown', (event) => this.#press(event));
    target.addEventListener('keyup', (event) => {
      this.#isHalf = event.shiftKey;
      this.#pressed.delete(event.code);
    });
    target.addEventListener('blur', () => this.#pressed.clear());
    for (const type of ['keydown', 'keyup'] as const) {
      target.addEventListener(type, ({ key }) => {
        // While Cmd is held, a Mac does not report that other keys were let go.
        if (key === 'Meta') this.#pressed.clear();
      });
    }
  }

  setActive(isActive: boolean): void {
    this.#isActive = isActive;
    this.#pressed.clear();
    for (const side of ['left', 'right'] as const) this.#sticks[side] = { x: 0, y: 0 };
  }

  read(seconds: number): Sticks {
    const target = { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } };
    for (const code of this.#pressed) {
      const binding = BINDINGS[code];
      if (binding) target[binding.side][binding.axis] += binding.sign * (this.#isHalf ? HALF_TRAVEL : 1);
    }
    for (const side of ['left', 'right'] as const) {
      for (const axis of ['x', 'y'] as const) {
        const from = this.#sticks[side][axis];
        const to = target[side][axis];
        const isLettingGo = Math.abs(to) < Math.abs(from);
        this.#sticks[side][axis] = approach(from, to, (isLettingGo ? RELEASE_RATE : PUSH_RATE) * seconds);
      }
    }
    return { left: { ...this.#sticks.left }, right: { ...this.#sticks.right } };
  }

  #press(event: KeyboardEvent): void {
    if (!this.#isActive) return;
    this.#isHalf = event.shiftKey;
    if (!(event.code in BINDINGS) || event.ctrlKey || event.metaKey || event.altKey) return;
    this.#pressed.add(event.code);
    event.preventDefault();
  }
}
