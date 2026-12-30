import type { InputKind } from '#application/ports.ts';
import type { StickPosition } from '#domain/controls/pattern.ts';
import { button, element, screenHeading, setText } from '../ui/dom.ts';
import { fill } from '../ui/format.ts';
import { controlsOf, type GameContext, type Screen } from './screen.ts';

const PUSHED = 0.4;

const isPushed = ({ x, y }: StickPosition): boolean => Math.hypot(x, y) > PUSHED;

/** Lets the player see both sticks respond, whichever input they use. */
export const inputCheckScreen = (context: GameContext): Screen => {
  const { text, input, touch } = context;
  const { screens } = text;
  const kinds: Record<InputKind, string> = {
    keyboard: screens.kindKeyboard,
    gamepad: screens.kindGamepad,
    touch: screens.kindTouch,
  };
  const using = element('p', { class: 'badge', attributes: { role: 'status' } });
  const both = element('p', { class: 'badge', attributes: { role: 'status' } }, screens.inputBoth);
  let hasUsedBoth = false;

  touch.setLabels(text, controlsOf(context).pattern);
  touch.setVisible(true);
  touch.centre();
  input.setActive(true);

  return {
    element: element(
      'main',
      { class: 'page with-sticks' },
      element(
        'div',
        { class: 'card stack' },
        screenHeading(screens.inputTitle),
        element('p', {}, screens.inputHelp),
        using,
        both,
        button(screens.continue, () => context.go({ name: 'stages' }), 'primary'),
        element(
          'ul',
          {},
          element('li', {}, screens.inputTouch),
          element('li', {}, screens.inputKeyboard),
          element('li', {}, screens.inputGamepad),
        ),
      ),
      touch.element,
    ),
    update(seconds) {
      const sticks = input.read(seconds);
      touch.show(sticks, null);
      const { lastUsed } = input;
      setText(
        using,
        lastUsed ? fill(screens.inputUsing, { kind: kinds[lastUsed] }) : screens.inputNothingYet,
      );
      hasUsedBoth ||= isPushed(sticks.left) && isPushed(sticks.right);
      both.classList.toggle('good', hasUsedBoth);
      setText(both, hasUsedBoth ? screens.inputBothDone : screens.inputBoth);
    },
    dispose() {
      input.setActive(false);
      touch.setVisible(false);
    },
  };
};
