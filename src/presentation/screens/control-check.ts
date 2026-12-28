import { type ControlChoice, PRESET_PATTERNS } from '#application/settings.ts';
import {
  MACHINE_FUNCTIONS,
  type MachineFunction,
  MOVEMENT_NAMES,
  type Movement,
} from '#domain/controls/movements.ts';
import {
  type ControlPattern,
  findConflicts,
  STICK_DIRECTIONS,
  STICK_SIDES,
  type StickDirection,
  type StickMove,
  type StickSide,
  stickMoveFor,
} from '#domain/controls/pattern.ts';
import { button, type Child, element, replaceContent, screenHeading, setText } from '../ui/dom.ts';
import { fill, stickMoveText } from '../ui/format.ts';
import type { GameContext, Screen } from './screen.ts';

/** The movement each function's direction is chosen for. The opposite one follows from it. */
const CHOSEN: Readonly<Record<MachineFunction, Movement>> = {
  boom: 'boomUp',
  dipper: 'dipperOut',
  bucket: 'bucketCurl',
  swing: 'swingRight',
};

/** Asks how the player's own machine works. There is no default, because a wrong one teaches a bad habit. */
export const controlCheckScreen = (context: GameContext): Screen => {
  const { text, settings } = context;
  const { screens } = text;
  const content = element('div', { class: 'card stack' });
  const isFirstTime = settings.current.controls === null;

  const show = (...children: readonly Child[]): void => {
    replaceContent(content, ...children);
    content.querySelector<HTMLElement>('h1')?.focus();
  };

  const finish = (choice: ControlChoice): void => {
    settings.update({ controls: choice });
    context.go({ name: isFirstTime ? 'input' : 'settings' });
  };

  const directionsTable = (pattern: ControlPattern): HTMLElement => {
    const rows = MOVEMENT_NAMES.map((movement) =>
      element(
        'tr',
        {},
        element('th', { attributes: { scope: 'row' } }, text.movements[movement]),
        element('td', {}, stickMoveText(text, stickMoveFor(pattern, movement))),
      ),
    );
    const head = element(
      'tr',
      {},
      element('th', { attributes: { scope: 'col' } }, screens.tableMovement),
      element('th', { attributes: { scope: 'col' } }, screens.tableStick),
    );
    return element('table', {}, element('thead', {}, head), element('tbody', {}, ...rows));
  };

  const askQuestion = (): void =>
    show(
      screenHeading(screens.controlQuestion),
      element('p', {}, screens.controlHelp),
      element(
        'div',
        { class: 'choices' },
        button(screens.answerLeft, () => compare('sae'), 'primary'),
        button(screens.answerRight, () => compare('iso'), 'primary'),
        button(screens.answerOther, () => customise(PRESET_PATTERNS.sae)),
        button(screens.answerUnsure, () => tryOut('sae')),
      ),
      element('p', { class: 'hint' }, screens.controlUnsure),
      !isFirstTime && button(screens.back, context.back, 'quiet'),
    );

  const patternName = (name: 'sae' | 'iso'): string =>
    ({ sae: screens.patternSae, iso: screens.patternIso })[name];

  const compare = (name: 'sae' | 'iso'): void => {
    const pattern = PRESET_PATTERNS[name];
    show(
      screenHeading(screens.tableTitle),
      element('p', {}, screens.tableHelp),
      directionsTable(pattern),
      button(screens.tableConfirm, () => finish({ name, pattern, isConfirmed: true }), 'primary'),
      button(screens.tableChange, () => customise(pattern)),
      button(screens.back, askQuestion, 'quiet'),
    );
  };

  /** For players who cannot check yet. Lessons stay marked until the pattern is confirmed. */
  const tryOut = (name: 'sae' | 'iso'): void => {
    const pattern = PRESET_PATTERNS[name];
    show(
      screenHeading(patternName(name)),
      element('p', { class: 'badge warning' }, screens.notConfirmed),
      element('p', {}, screens.controlHelp),
      directionsTable(pattern),
      button(screens.tableTry, () => finish({ name, pattern, isConfirmed: false }), 'primary'),
      button(screens.tryOther, () => tryOut(name === 'sae' ? 'iso' : 'sae')),
      button(screens.back, askQuestion, 'quiet'),
    );
  };

  const customise = (from: ControlPattern): void => {
    let pattern = from;
    const table = element('div', {}, directionsTable(pattern));
    const problem = element('p', { class: 'badge danger', attributes: { role: 'alert' } });
    const save = button(
      screens.tableConfirm,
      () => finish({ name: 'custom', pattern, isConfirmed: true }),
      'primary',
    );
    const refresh = (): void => {
      const conflicts = findConflicts(pattern);
      const names = conflicts.map((name) => text.functions[name]).join(', ');
      setText(problem, conflicts.length > 0 ? fill(screens.customConflict, { names }) : '');
      problem.hidden = conflicts.length === 0;
      save.disabled = conflicts.length > 0;
      table.replaceChildren(directionsTable(pattern));
    };
    const fields = MACHINE_FUNCTIONS.map((machineFunction) =>
      moveField(machineFunction, pattern[machineFunction], (move) => {
        pattern = { ...pattern, [machineFunction]: move };
        refresh();
      }),
    );
    refresh();
    show(
      screenHeading(screens.customTitle),
      element('p', {}, screens.customHelp),
      element('div', { class: 'fields' }, ...fields),
      problem,
      table,
      save,
      button(screens.back, askQuestion, 'quiet'),
    );
  };

  const moveField = (
    machineFunction: MachineFunction,
    current: StickMove,
    onChange: (move: StickMove) => void,
  ): HTMLElement => {
    const select = element('select', { attributes: { name: machineFunction } });
    for (const side of STICK_SIDES) {
      for (const direction of STICK_DIRECTIONS) {
        const option = element('option', { attributes: { value: `${side} ${direction}` } });
        option.textContent = stickMoveText(text, { side, direction });
        option.selected = current.side === side && current.direction === direction;
        select.append(option);
      }
    }
    select.addEventListener('change', () => {
      const [side, direction] = select.value.split(' ') as [StickSide, StickDirection];
      onChange({ side, direction });
    });
    return element('label', { class: 'field' }, text.movements[CHOSEN[machineFunction]], select);
  };

  askQuestion();
  return { element: element('main', { class: 'page' }, content) };
};
