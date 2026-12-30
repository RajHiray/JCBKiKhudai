import { PRESET_PATTERNS } from '#application/settings.ts';
import { LESSON_MOVEMENTS } from '#content/lessons.ts';
import { stickMoveFor } from '#domain/controls/pattern.ts';
import type { StageDefinition } from '#domain/exercises/stage-run.ts';
import { button, element, screenHeading } from '../ui/dom.ts';
import { fill, stickMoveText } from '../ui/format.ts';
import { controlsOf, type GameContext, type Screen } from './screen.ts';

/** Stages where there is nothing to practise beforehand: the setup questions and the final job. */
const isTestOnly = ({ exercise }: StageDefinition): boolean =>
  exercise.kind === 'setup' || exercise.kind === 'job';

/** The lesson card for one stage. Stick directions come from the player's own pattern. */
export const lessonScreen = (context: GameContext, stage: StageDefinition): Screen => {
  const { text, settings } = context;
  const { screens } = text;
  const lesson = text.lessons[stage.id];
  if (!lesson) throw new Error(`Stage ${stage.id} has no lesson`);
  const controls = controlsOf(context);

  const section = (title: string, ...body: readonly (Node | string)[]): HTMLElement =>
    element('section', {}, element('h2', {}, title), ...body);
  const paragraph = (title: string, words: string | undefined): HTMLElement | null =>
    words ? section(title, element('p', {}, words)) : null;

  const movements = LESSON_MOVEMENTS[stage.id] ?? [];
  const sticks = movements.map((movement) =>
    element(
      'li',
      {},
      element('strong', {}, `${text.movements[movement]}: `),
      stickMoveText(text, stickMoveFor(controls.pattern, movement)),
    ),
  );

  const play = (mode: 'watch' | 'practise' | 'test') => () =>
    context.go({ name: 'play', stage: stage.id, mode });
  const actions = isTestOnly(stage)
    ? [button(screens.start, play('test'), 'primary')]
    : [
        button(screens.warmUp, () => context.go({ name: 'warmUp', stage: stage.id })),
        button(screens.watch, play('watch')),
        button(screens.practise, play('practise'), 'primary'),
        button(screens.test, play('test')),
      ];

  const tryOther = (): void => {
    const name = controls.name === 'sae' ? 'iso' : 'sae';
    settings.update({ controls: { name, pattern: PRESET_PATTERNS[name], isConfirmed: false } });
    context.go({ name: 'lesson', stage: stage.id });
  };

  return {
    element: element(
      'main',
      { class: 'page' },
      element(
        'article',
        { class: 'card stack' },
        element('p', { class: 'brand' }, fill(screens.stage, { number: stage.id })),
        screenHeading(lesson.name),
        element('p', { class: 'goal' }, lesson.goal),
        !controls.isConfirmed &&
          element(
            'div',
            { class: 'row' },
            element('span', { class: 'badge warning' }, screens.notConfirmed),
            button(screens.tryOther, tryOther, 'quiet'),
          ),
        element('div', { class: 'choices' }, ...actions),
        sticks.length > 0 && section(screens.lessonSticks, element('ul', { class: 'moves' }, ...sticks)),
        paragraph(screens.lessonResponse, lesson.response),
        section(
          screens.lessonSteps,
          element('ol', {}, ...lesson.steps.map((step) => element('li', {}, step))),
        ),
        paragraph(screens.lessonCoordination, lesson.coordination),
        paragraph(screens.lessonMistake, lesson.mistake),
        paragraph(screens.lessonTip, lesson.tip),
        button(screens.toMap, () => context.go({ name: 'stages' }), 'quiet'),
      ),
    ),
  };
};
