import type { StickSource } from '#application/ports.ts';
import type { TouchStickSettings } from '#application/settings.ts';
import type { GameText } from '#content/text.ts';
import {
  CENTRED_STICKS,
  type ControlPattern,
  movementFor,
  STICK_DIRECTIONS,
  STICK_SIDES,
  type StickPosition,
  type StickSide,
  type Sticks,
} from '#domain/controls/pattern.ts';
import { element, setText } from './dom.ts';

/** How far the knob travels, as a share of half the pad. */
const TRAVEL = 0.62;
const CENTRE: StickPosition = { x: 0, y: 0 };

/** One round stick on the screen. It shows a stick position and can be dragged with a finger or the mouse. */
class StickPad {
  readonly element: HTMLElement;
  readonly #base = element('div', { class: 'pad-base' });
  readonly #knob = element('div', { class: 'pad-knob' });
  readonly #advice = element('div', { class: 'pad-advice' });
  readonly #labels = new Map(
    STICK_DIRECTIONS.map((direction) => [direction, element('span', { class: `pad-label ${direction}` })]),
  );
  /** The finger holding this stick. Each pad follows its own finger, so two hands work at the same time. */
  #finger: number | null = null;
  #held = CENTRE;

  constructor(side: StickSide) {
    this.#base.append(this.#advice, this.#knob);
    this.element = element('div', { class: `pad ${side}`, attributes: { 'data-stick': side } });
    this.element.append(this.#base, ...this.#labels.values());
    this.#base.addEventListener('pointerdown', (event) => {
      if (this.#finger !== null) return;
      this.#finger = event.pointerId;
      this.#base.setPointerCapture(event.pointerId);
      this.#follow(event);
      event.preventDefault();
    });
    this.#base.addEventListener('pointermove', (event) => {
      if (event.pointerId === this.#finger) this.#follow(event);
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      this.#base.addEventListener(name, (event) => {
        if (event.pointerId === this.#finger) this.letGo();
      });
    }
    this.#base.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  get held(): StickPosition {
    return this.#held;
  }

  letGo(): void {
    this.#finger = null;
    this.#held = CENTRE;
    this.show(CENTRE);
  }

  show(position: StickPosition): void {
    this.#move(this.#knob, position);
  }

  /** Marks where an expert would hold the stick, or hides the mark. */
  advise(position: StickPosition | null): void {
    const isUseful = position !== null && Math.hypot(position.x, position.y) > 0.12;
    this.#advice.classList.toggle('shown', isUseful);
    if (isUseful) this.#move(this.#advice, position);
  }

  label(text: string, direction: (typeof STICK_DIRECTIONS)[number]): void {
    const label = this.#labels.get(direction);
    if (label) setText(label, text);
  }

  #follow({ clientX, clientY }: PointerEvent): void {
    const { left, top, width, height } = this.#base.getBoundingClientRect();
    const reach = (width / 2) * TRAVEL;
    const x = (clientX - left - width / 2) / reach;
    const y = -(clientY - top - height / 2) / reach;
    const beyond = Math.max(1, Math.hypot(x, y));
    this.#held = { x: x / beyond, y: y / beyond };
    this.show(this.#held);
  }

  #move(knob: HTMLElement, { x, y }: StickPosition): void {
    const share = (travel: number): string => `${(travel * TRAVEL * 50).toFixed(1)}cqw`;
    knob.style.translate = `${share(x)} ${share(-y)}`;
  }
}

/** The two sticks drawn over the game. They work by touch and also show what the hands do in lessons. */
export class TouchSticks implements StickSource {
  readonly kind = 'touch';
  readonly element = element('div', { class: 'sticks' });
  readonly #pads: Readonly<Record<StickSide, StickPad>> = {
    left: new StickPad('left'),
    right: new StickPad('right'),
  };

  constructor() {
    this.element.append(this.#pads.left.element, this.#pads.right.element);
  }

  setActive(isActive: boolean): void {
    this.element.classList.toggle('active', isActive);
    for (const side of STICK_SIDES) this.#pads[side].letGo();
  }

  read(): Sticks {
    return { left: this.#pads.left.held, right: this.#pads.right.held };
  }

  setVisible(isVisible: boolean): void {
    this.element.classList.toggle('visible', isVisible);
  }

  /** Draws the sticks where they really are, whichever input moves them. */
  show(sticks: Sticks, advice: Sticks | null): void {
    for (const side of STICK_SIDES) {
      this.#pads[side].show(sticks[side]);
      this.#pads[side].advise(advice?.[side] ?? null);
    }
  }

  /** Writes what each push does around the sticks, or clears it when `pattern` is null. */
  setLabels(text: GameText, pattern: ControlPattern | null): void {
    for (const side of STICK_SIDES) {
      for (const direction of STICK_DIRECTIONS) {
        const movement = pattern && movementFor(pattern, { side, direction });
        this.#pads[side].label(movement ? text.movements[movement] : '', direction);
      }
    }
  }

  /** The layout belongs to the page, so screens can keep clear of the sticks. */
  setLayout({ size, side, bottom }: TouchStickSettings): void {
    const { style } = document.documentElement;
    style.setProperty('--stick-size', `${size}px`);
    style.setProperty('--stick-side', `${side}px`);
    style.setProperty('--stick-bottom', `${bottom}px`);
  }

  /** Back to the middle, for a screen that starts fresh. */
  centre(): void {
    this.show(CENTRED_STICKS, null);
  }
}
