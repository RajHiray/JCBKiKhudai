import { FREE_DIG_AFTER } from '#content/stages.ts';
import type { StageDefinition } from '#domain/exercises/stage-run.ts';
import { button, element, screenHeading } from '../ui/dom.ts';
import { fill } from '../ui/format.ts';
import { starsElement } from '../ui/stars.ts';
import { controlsOf, type GameContext, isFreeDigOpen, isStageOpen, type Screen } from './screen.ts';

interface CardDetails {
  readonly label: string;
  readonly title: string;
  readonly note: string | HTMLElement;
  readonly isOpen: boolean;
  readonly onOpen: () => void;
}

const card = ({ label, title, note, isOpen, onOpen }: CardDetails): HTMLElement => {
  const created = element(
    'button',
    { class: 'stage-card', attributes: { type: 'button' }, on: { click: onOpen } },
    element('span', { class: 'stage-number' }, label),
    element('span', { class: 'stage-name' }, title),
    element('span', { class: 'stage-note' }, note),
  );
  created.disabled = !isOpen;
  return created;
};

/** Every stage with its best result. */
export const stageMapScreen = (context: GameContext): Screen => {
  const { text, stages, progress } = context;
  const { screens, lessons } = text;

  const stageCard = ({ id }: StageDefinition): HTMLElement => {
    const best = progress.best(id);
    const isOpen = isStageOpen(context, id);
    return card({
      label: fill(screens.stage, { number: id }),
      title: lessons[id]?.name ?? '',
      note: best ? starsElement(text, best.stars, best.points) : isOpen ? '' : screens.mapLocked,
      isOpen,
      onOpen: () => context.go({ name: 'lesson', stage: id }),
    });
  };
  const freeDig = card({
    label: screens.freeDig,
    title: screens.freeDigHelp,
    note: isFreeDigOpen(context) ? '' : fill(screens.freeDigLocked, { number: FREE_DIG_AFTER }),
    isOpen: isFreeDigOpen(context),
    onOpen: () => context.go({ name: 'freeDig' }),
  });

  return {
    element: element(
      'main',
      { class: 'page wide' },
      element(
        'header',
        { class: 'page-header' },
        element('p', { class: 'brand' }, screens.title),
        button(screens.settings, () => context.go({ name: 'settings' })),
      ),
      screenHeading(screens.mapTitle),
      element('p', {}, screens.mapHelp),
      !controlsOf(context).isConfirmed && element('p', { class: 'badge warning' }, screens.notConfirmed),
      element('div', { class: 'stage-grid' }, ...stages.map(stageCard), freeDig),
      element('p', { class: 'hint' }, screens.safety),
    ),
  };
};
