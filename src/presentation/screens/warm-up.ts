import { commandsFromSticks } from '#domain/controls/pattern.ts';
import { WarmUp } from '#domain/exercises/warm-up.ts';
import { TICK } from '#domain/worksite/observation.ts';
import { button, element, screenHeading, setText } from '../ui/dom.ts';
import { fill } from '../ui/format.ts';
import { controlsOf, type GameContext, type Screen } from './screen.ts';

const LONGEST_CATCH_UP = 0.1;

/** Twenty seconds of "do this now". The sticks have no labels here, because those would give the answer away. */
export const warmUpScreen = (context: GameContext, stage: number): Screen => {
  const { text, input, touch, sound, random } = context;
  const { screens } = text;
  const { pattern } = controlsOf(context);
  const heading = screenHeading(screens.warmUp);
  const clock = element('p', { class: 'hint' });
  const prompt = element('p', {}, screens.warmUpCall);
  const call = element('p', { class: 'call', attributes: { role: 'status' } });
  const actions = element('div', { class: 'choices' });
  let warmUp = new WarmUp(random);
  let owed = 0;

  const showResult = (): void => {
    setText(prompt, '');
    setText(clock, '');
    setText(call, fill(screens.warmUpDone, { right: warmUp.right, wrong: warmUp.wrong }));
    actions.replaceChildren(
      button(screens.warmUpAgain, start),
      button(screens.continue, () => context.go({ name: 'lesson', stage }), 'primary'),
    );
  };
  const start = (): void => {
    warmUp = new WarmUp(random);
    call.className = 'call';
    actions.replaceChildren(button(screens.back, context.back, 'quiet'));
  };

  touch.setLabels(text, null);
  touch.setVisible(true);
  touch.centre();
  input.setActive(true);
  start();

  return {
    element: element(
      'main',
      { class: 'page with-sticks' },
      element('div', { class: 'card stack centred' }, heading, clock, prompt, call, actions),
      touch.element,
    ),
    update(seconds) {
      const sticks = input.read(seconds);
      touch.show(sticks, null);
      if (warmUp.isDone) return;
      owed += Math.min(seconds, LONGEST_CATCH_UP);
      while (owed >= TICK && !warmUp.isDone) {
        owed -= TICK;
        const answer = warmUp.update(commandsFromSticks(sticks, pattern));
        if (answer) {
          sound.play(answer);
          call.className = `call ${answer}`;
        }
      }
      if (warmUp.isDone) {
        showResult();
        return;
      }
      if (!warmUp.isWaitingForRelease) call.className = 'call';
      const isWrong = call.classList.contains('wrong');
      const release = isWrong ? screens.warmUpReleaseWrong : screens.warmUpRelease;
      setText(prompt, warmUp.isWaitingForRelease ? release : screens.warmUpCall);
      setText(call, text.movements[warmUp.call]);
      setText(clock, fill(screens.secondsLeft, { seconds: Math.ceil(warmUp.secondsLeft) }));
    },
    dispose() {
      input.setActive(false);
      touch.setVisible(false);
    },
  };
};
