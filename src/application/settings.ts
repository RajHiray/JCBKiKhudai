import { MACHINE_FUNCTIONS } from '#domain/controls/movements.ts';
import {
  type ControlPattern,
  findConflicts,
  ISO_PATTERN,
  SAE_PATTERN,
  STICK_DIRECTIONS,
  STICK_SIDES,
  type StickMove,
} from '#domain/controls/pattern.ts';
import { clamp } from '#shared/math.ts';
import type { KeyValueStore } from './ports.ts';

export type PatternName = 'sae' | 'iso' | 'custom';

/** The player's answer to the control check. */
export interface ControlChoice {
  readonly name: PatternName;
  readonly pattern: ControlPattern;
  /** True once the player has compared every direction with the real machine. */
  readonly isConfirmed: boolean;
}

export const TOUCH_STICK_MODES = ['auto', 'always', 'never'] as const;

export interface TouchStickSettings {
  readonly show: (typeof TOUCH_STICK_MODES)[number];
  /** Diameter, and distance from the nearest side and from the bottom, in CSS pixels. */
  readonly size: number;
  readonly side: number;
  readonly bottom: number;
}

export interface Settings {
  /** Null until the control check is done. There is no default pattern on purpose. */
  readonly controls: ControlChoice | null;
  readonly touchSticks: TouchStickSettings;
  readonly volume: number;
  readonly detail: 'high' | 'low';
  /** Opens every stage without passing the ones before it. */
  readonly isEverythingOpen: boolean;
}

export const TOUCH_STICK_LIMITS = {
  size: { min: 120, max: 260 },
  side: { min: 24, max: 240 },
  bottom: { min: 24, max: 240 },
} as const;

export const DEFAULT_SETTINGS: Settings = {
  controls: null,
  touchSticks: { show: 'auto', size: 170, side: 48, bottom: 48 },
  volume: 0.5,
  detail: 'high',
  isEverythingOpen: false,
};

export const PRESET_PATTERNS: Readonly<Record<'sae' | 'iso', ControlPattern>> = {
  sae: SAE_PATTERN,
  iso: ISO_PATTERN,
};

const KEY = 'jcbkikhudai.settings';

type Unknown = Readonly<Record<string, unknown>>;

const asObject = (value: unknown): Unknown =>
  typeof value === 'object' && value !== null ? (value as Unknown) : {};

const oneOf = <T extends string>(options: readonly T[], value: unknown, fallback: T): T =>
  options.find((option) => option === value) ?? fallback;

const numberIn = ({ min, max }: { min: number; max: number }, value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? clamp(value, min, max) : fallback;

const isStickMove = (value: unknown): value is StickMove => {
  const { side, direction } = asObject(value);
  return STICK_SIDES.some((name) => name === side) && STICK_DIRECTIONS.some((name) => name === direction);
};

const readPattern = (name: PatternName, value: unknown): ControlPattern | null => {
  if (name !== 'custom') return PRESET_PATTERNS[name];
  const pattern = asObject(value);
  if (!MACHINE_FUNCTIONS.every((machineFunction) => isStickMove(pattern[machineFunction]))) return null;
  const custom = pattern as unknown as ControlPattern;
  return findConflicts(custom).length === 0 ? custom : null;
};

/** Saved controls that cannot be read are dropped, so the player is asked again instead of guessing. */
const readControls = (value: unknown): ControlChoice | null => {
  const { name, pattern, isConfirmed } = asObject(value);
  if (name !== 'sae' && name !== 'iso' && name !== 'custom') return null;
  const readable = readPattern(name, pattern);
  return readable && { name, pattern: readable, isConfirmed: isConfirmed === true };
};

const parse = (text: string | null): unknown => {
  try {
    return text === null ? null : JSON.parse(text);
  } catch {
    return null;
  }
};

const readSettings = (text: string | null): Settings => {
  const saved = asObject(parse(text));
  const touch = asObject(saved.touchSticks);
  const { touchSticks } = DEFAULT_SETTINGS;
  return {
    controls: readControls(saved.controls),
    touchSticks: {
      show: oneOf(TOUCH_STICK_MODES, touch.show, touchSticks.show),
      size: numberIn(TOUCH_STICK_LIMITS.size, touch.size, touchSticks.size),
      side: numberIn(TOUCH_STICK_LIMITS.side, touch.side, touchSticks.side),
      bottom: numberIn(TOUCH_STICK_LIMITS.bottom, touch.bottom, touchSticks.bottom),
    },
    volume: numberIn({ min: 0, max: 1 }, saved.volume, DEFAULT_SETTINGS.volume),
    detail: oneOf(['high', 'low'], saved.detail, DEFAULT_SETTINGS.detail),
    isEverythingOpen: saved.isEverythingOpen === true,
  };
};

/** The player's settings, kept on this device. */
export class SettingsService {
  readonly #store: KeyValueStore;
  readonly #listeners = new Set<(settings: Settings) => void>();
  #current: Settings;

  constructor(store: KeyValueStore) {
    this.#store = store;
    this.#current = readSettings(store.read(KEY));
  }

  get current(): Settings {
    return this.#current;
  }

  update(change: Partial<Settings>): void {
    this.#current = { ...this.#current, ...change };
    this.#store.write(KEY, JSON.stringify(this.#current));
    for (const listener of this.#listeners) listener(this.#current);
  }

  /** Calls back now and after every change. Returns a function that stops it. */
  watch(listener: (settings: Settings) => void): () => void {
    this.#listeners.add(listener);
    listener(this.#current);
    return () => this.#listeners.delete(listener);
  }
}
