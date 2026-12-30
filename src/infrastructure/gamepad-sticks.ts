import type { StickSource } from '#application/ports.ts';
import { CENTRED_STICKS, type Sticks } from '#domain/controls/pattern.ts';

/**
 * The two thumbsticks of the first connected gamepad. Only the standard layout is used, because on others the same
 * numbers can be a trigger, which would push a stick without being touched.
 */
export class GamepadSticks implements StickSource {
  readonly kind = 'gamepad';
  readonly #navigator: Navigator;
  #isActive = false;

  constructor(navigator: Navigator) {
    this.#navigator = navigator;
  }

  setActive(isActive: boolean): void {
    this.#isActive = isActive;
  }

  read(): Sticks {
    if (!this.#isActive) return CENTRED_STICKS;
    const pad = this.#connected();
    if (!pad) return CENTRED_STICKS;
    const [leftX = 0, leftY = 0, rightX = 0, rightY = 0] = pad.axes;
    // Browsers report pulling a stick back as positive, the opposite of this game.
    return { left: { x: leftX, y: -leftY }, right: { x: rightX, y: -rightY } };
  }

  #connected(): Gamepad | null {
    try {
      const pads = this.#navigator.getGamepads?.() ?? [];
      return pads.find((pad) => pad?.connected && pad.mapping === 'standard') ?? null;
    } catch {
      // Some browsers refuse gamepads on pages opened from a file.
      return null;
    }
  }
}
