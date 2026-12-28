import type { GameText } from '#content/text.ts';
import type { Procedure, ProcedureOption } from '#domain/exercises/procedure.ts';
import { SCORE_CATEGORIES } from '#domain/exercises/scoring.ts';
import type { RunResult, StageRun } from '#domain/exercises/stage-run.ts';
import { button, element, setText } from './dom.ts';
import { fill, taskText, timesText } from './format.ts';
import { starsElement } from './stars.ts';

/** Asks the questions of a procedure, such as naming a part or choosing the next step. */
export class ProcedurePanel {
  readonly element = element('section', { class: 'panel stack' });
  readonly #text: GameText;
  readonly #onAnswer: (option: ProcedureOption) => boolean;
  #asked: Procedure | null = null;
  #step = 0;

  constructor(text: GameText, onAnswer: (option: ProcedureOption) => boolean) {
    this.#text = text;
    this.#onAnswer = onAnswer;
  }

  update({ exercise }: StageRun): void {
    const { procedure } = exercise;
    this.element.hidden = procedure === null;
    const step = procedure?.completed.length ?? 0;
    // A restart brings a new procedure that can be at the same step as the old one.
    if (!procedure || (procedure === this.#asked && step === this.#step)) return;
    this.#asked = procedure;
    this.#step = step;

    const { screens, choices } = this.#text;
    const isAboutParts = procedure.kind === 'parts';
    const reply = element('p', { class: 'badge warning', attributes: { role: 'alert' } });
    reply.hidden = true;
    const options = procedure.options.map((option) => {
      const choice = button(choices[option], () => {
        if (this.#onAnswer(option)) {
          // The next question appears with the next picture. Until then a second tap must not count for it.
          for (const other of options) other.disabled = true;
          return;
        }
        choice.disabled = true;
        const { wrongPart, wrongStep } = this.#text.mistakes;
        setText(reply, isAboutParts ? wrongPart : wrongStep);
        reply.hidden = false;
      });
      return choice;
    });
    const done = procedure.completed.map((step) => element('li', {}, choices[step]));
    this.element.replaceChildren(
      element('h2', {}, taskText(this.#text, exercise.task)),
      element('p', { class: 'hint' }, isAboutParts ? screens.partQuestion : screens.nextStep),
      element('div', { class: 'choices' }, ...options),
      reply,
      ...(isAboutParts || done.length === 0 ? [] : [element('ol', { class: 'done-steps' }, ...done)]),
    );
  }
}

export interface PauseActions {
  readonly onResume: () => void;
  readonly onRestart: () => void;
  readonly onLeave: () => void;
}

/** A window over the game that holds the focus until a button is chosen. `onDismiss` runs when Esc closes it. */
export const openDialog = (
  label: string,
  onDismiss: () => void,
  ...children: readonly (Node | null)[]
): HTMLDialogElement => {
  const dialog = element('dialog', { attributes: { 'aria-label': label }, on: { cancel: onDismiss } });
  dialog.append(element('div', { class: 'stack' }, ...children));
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove());
  dialog.showModal();
  return dialog;
};

export const openPause = (
  { screens }: GameText,
  { onResume, onRestart, onLeave }: PauseActions,
): HTMLDialogElement => {
  const choose = (action: () => void) => () => {
    dialog.close();
    action();
  };
  const dialog = openDialog(
    screens.paused,
    onResume,
    element('h2', {}, screens.paused),
    button(screens.resume, choose(onResume), 'primary'),
    button(screens.restart, choose(onRestart)),
    button(screens.leave, choose(onLeave), 'quiet'),
  );
  return dialog;
};

/** Score, stars and the one thing to work on next. */
export const resultContent = (text: GameText, { isPassed, score, fixNext }: RunResult): HTMLElement => {
  const { screens, categories, fixes } = text;
  const bars = SCORE_CATEGORIES.filter((category) => score.categories[category] !== undefined).map(
    (category) => {
      const percent = Math.round((score.categories[category] ?? 0) * 100);
      const bar = element('progress', {
        attributes: { max: '100', value: String(percent), 'aria-label': categories[category] },
      });
      return element(
        'li',
        {},
        element('span', {}, categories[category]),
        bar,
        element('span', {}, `${percent}%`),
      );
    },
  );
  const advice = fixNext
    ? fill(fixes[fixNext.mistake], { times: timesText(text, fixNext.count) })
    : screens.noMistakes;
  return element(
    'div',
    { class: 'stack' },
    element('h2', { class: isPassed ? 'good' : '' }, isPassed ? screens.passed : screens.notYet),
    starsElement(text, score.stars, score.points),
    element('p', {}, fill(screens.score, { points: score.points })),
    element('ul', { class: 'bars' }, ...bars),
    element('h3', {}, screens.fixNext),
    element('p', {}, advice),
  );
};
