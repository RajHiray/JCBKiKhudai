import type { SoundPlayer } from '#application/ports.ts';
import type { ProgressService } from '#application/progress.ts';
import type { ControlChoice, SettingsService } from '#application/settings.ts';
import type { StickInput } from '#application/stick-input.ts';
import type { GameText } from '#content/text.ts';
import type { StageDefinition } from '#domain/exercises/stage-run.ts';
import type { Random } from '#shared/random.ts';
import type { SiteView } from '../three/site-view.ts';
import type { Route } from '../ui/routes.ts';
import type { TouchSticks } from '../ui/touch-sticks.ts';

export interface Screen {
  readonly element: HTMLElement;
  /** Called for every picture drawn, with the time since the last one. */
  update?(seconds: number): void;
  dispose?(): void;
}

/** What every screen can use. */
export interface GameContext {
  readonly text: GameText;
  readonly stages: readonly StageDefinition[];
  readonly settings: SettingsService;
  readonly progress: ProgressService;
  readonly input: StickInput;
  readonly touch: TouchSticks;
  readonly sound: SoundPlayer;
  readonly random: Random;
  /** Null when the device cannot draw 3D graphics. */
  readonly site: () => SiteView | null;
  readonly go: (route: Route) => void;
  readonly back: () => void;
}

/** The player's pattern. Screens that need one are only opened after the control check. */
export const controlsOf = ({ settings }: GameContext): ControlChoice => {
  const { controls } = settings.current;
  if (!controls) throw new Error('This screen needs the control check first');
  return controls;
};

export const isStageOpen = ({ settings, progress }: GameContext, stage: number): boolean =>
  settings.current.isEverythingOpen || progress.isOpen(stage);

export const isFreeDigOpen = ({ settings, progress }: GameContext): boolean =>
  settings.current.isEverythingOpen || progress.isFreeDigOpen;

/** Whether the sticks should be drawn. Lessons always show them, because they teach what the hands do. */
export const areSticksShown = ({ settings, input }: GameContext, isGuided: boolean): boolean => {
  const { show } = settings.current.touchSticks;
  if (isGuided || show === 'always') return true;
  if (show === 'never') return false;
  const hasTouchOnly = input.lastUsed === null && window.matchMedia('(pointer: coarse)').matches;
  return input.lastUsed === 'touch' || hasTouchOnly;
};
