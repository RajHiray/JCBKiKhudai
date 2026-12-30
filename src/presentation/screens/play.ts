import { PlaySession } from '#application/play-session.ts';
import { CarryWaterExercise } from '#domain/exercises/carry-water.ts';
import { isSerious, type Mistake } from '#domain/exercises/exercise.ts';
import type { ProcedureOption } from '#domain/exercises/procedure.ts';
import type { CameraView, RunMode, StageDefinition } from '#domain/exercises/stage-run.ts';
import type { BucketContents } from '../three/arm-model.ts';
import { type Covered, NOTHING_COVERED } from '../three/camera-rig.ts';
import { button, element } from '../ui/dom.ts';
import { fill } from '../ui/format.ts';
import { Hud } from '../ui/hud.ts';
import { openDialog, openPause, ProcedurePanel, resultContent } from '../ui/panels.ts';
import { areSticksShown, controlsOf, type GameContext, type Screen } from './screen.ts';

/** Reminders about stick handling help in practice but would be a hint in a test. */
const COACHING: readonly Mistake[] = ['jerk', 'impact'];

/** Plays one stage: watching, practising, taking the test or digging freely. */
export const playScreen = (context: GameContext, stage: StageDefinition, mode: RunMode): Screen => {
  const { text, progress, input, touch, sound, random } = context;
  const { screens } = text;
  const { pattern } = controlsOf(context);
  const site = context.site();
  if (!site) {
    const message = element('div', { class: 'card stack' }, element('p', {}, screens.noGraphics));
    message.append(button(screens.back, context.back));
    return { element: element('main', { class: 'page' }, message) };
  }

  const isGuided = mode === 'watch' || mode === 'practise';
  const startSession = (): PlaySession => new PlaySession({ stage, mode, pattern, random });
  let session = startSession();
  let view: CameraView = stage.camera;
  let dialog: HTMLDialogElement | null = null;
  let isFinished = false;

  const leave = (): void =>
    context.go(mode === 'free' ? { name: 'stages' } : { name: 'lesson', stage: stage.id });
  const restart = (): void => {
    session = startSession();
    isFinished = false;
    site.load(session.run.observation.soil);
  };
  const pause = (): void => {
    if (session.isPaused || isFinished) return;
    session.pause();
    sound.stopEngine();
    dialog = openPause(text, { onResume: () => session.resume(), onRestart: restart, onLeave: leave });
  };

  const names: Record<RunMode, string> = {
    watch: screens.modeWatch,
    practise: screens.modePractise,
    test: screens.modeTest,
    free: screens.modeFree,
  };
  const hud = new Hud({
    text,
    title: mode === 'free' ? screens.freeDig : fill(screens.stage, { number: stage.id }),
    mode: names[mode],
    view,
    // The setup questions point the camera themselves.
    isViewFixed: stage.isCameraFixed === true || stage.exercise.kind === 'setup',
    onView: (chosen) => {
      view = chosen;
    },
    onPause: pause,
  });
  const questions = new ProcedurePanel(text, (option: ProcedureOption) => {
    const isRight = session.run.answer(option);
    sound.play(isRight ? 'right' : 'wrong');
    return isRight;
  });

  const react = (mistakes: readonly Mistake[]): void => {
    for (const mistake of mistakes) {
      if (mode === 'watch' || (COACHING.includes(mistake) && mode !== 'practise')) continue;
      hud.notice(mistake, isSerious(mistake));
      sound.play(isSerious(mistake) ? 'danger' : 'wrong');
    }
  };

  const contentsOf = (): BucketContents => {
    const { exercise, observation } = session.run;
    return exercise instanceof CarryWaterExercise
      ? { kind: 'water', share: exercise.waterLeft }
      : { kind: 'soil', share: observation.load };
  };

  const finish = (): void => {
    const { result } = session.run;
    if (!result || isFinished) return;
    isFinished = true;
    sound.stopEngine();
    const choose = (action: () => void) => () => {
      dialog?.close();
      action();
    };
    const again = button(screens.again, choose(restart));
    const toLesson = button(screens.back, choose(leave), 'quiet');
    if (mode === 'watch') {
      const practise = () => context.go({ name: 'play', stage: stage.id, mode: 'practise' });
      dialog = openDialog(
        screens.watchDone,
        leave,
        element('h2', {}, screens.watchDone),
        button(screens.practise, choose(practise), 'primary'),
        button(screens.watch, choose(restart)),
        toLesson,
      );
      return;
    }
    if (mode === 'test') progress.record(stage.id, result);
    if (result.isPassed) sound.play('passed');
    const next = mode === 'test' && result.isPassed ? progress.next(stage.id) : null;
    const goOn =
      next === null
        ? button(
            screens.test,
            choose(() => context.go({ name: 'play', stage: stage.id, mode: 'test' })),
            'primary',
          )
        : button(
            screens.nextStage,
            choose(() => context.go({ name: 'lesson', stage: next })),
            'primary',
          );
    const isWorthOffering = next !== null || (mode === 'practise' && result.isPassed);
    dialog = openDialog(
      result.isPassed ? screens.passed : screens.notYet,
      leave,
      resultContent(text, result),
      isWorthOffering ? goOn : null,
      again,
      button(
        screens.toMap,
        choose(() => context.go({ name: 'stages' })),
      ),
      toLesson,
    );
  };

  const box = element('div', { class: 'site' }, site.canvas);
  /** The questions sit on the right, or along the bottom of an upright phone. */
  const coveredByQuestions = (): Covered => {
    if (questions.element.hidden) return NOTHING_COVERED;
    const { left, top } = questions.element.getBoundingClientRect();
    const isAlongBottom = left < box.clientWidth / 4;
    return isAlongBottom
      ? { right: 0, bottom: box.clientHeight - top }
      : { right: box.clientWidth - left, bottom: 0 };
  };
  const pauseWhenHidden = (): void => {
    if (document.hidden) pause();
  };
  const noteTouch = ({ pointerType }: PointerEvent): void => {
    if (pointerType === 'touch') input.noteUse('touch');
  };
  const pauseOnEscape = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    // Without this, the key press that opens the window, or holding the key down, would close it again.
    if (!dialog?.open || event.repeat) event.preventDefault();
    pause();
  };
  const sizes = new ResizeObserver(() => site.resize());
  sizes.observe(box);
  document.addEventListener('visibilitychange', pauseWhenHidden);
  window.addEventListener('keydown', pauseOnEscape);
  window.addEventListener('pointerdown', noteTouch, true);
  touch.setLabels(text, isGuided ? pattern : null);
  touch.centre();
  input.setActive(mode !== 'watch');
  site.load(session.run.observation.soil);

  return {
    element: element('main', { class: 'play' }, box, hud.element, touch.element, questions.element),
    update(seconds) {
      const { run } = session;
      const isAsking = run.exercise.procedure !== null;
      react(session.advance(seconds, input.read(seconds)));
      const isRunning = !session.isPaused && !isAsking && run.status === 'running';
      if (isRunning) sound.runEngine(session.effort);

      touch.setVisible(!isAsking && areSticksShown(context, isGuided));
      touch.show(session.sticks, mode === 'practise' && isRunning ? session.advice : null);
      hud.update(run, seconds);
      questions.update(run);
      site.render(
        {
          observation: run.observation,
          markers: run.exercise.markers,
          sticks: session.sticks,
          view,
          contents: contentsOf(),
          isGhost: mode === 'watch',
          covered: coveredByQuestions(),
        },
        seconds,
      );
      if (run.status !== 'running') finish();
    },
    dispose() {
      dialog?.close();
      sizes.disconnect();
      document.removeEventListener('visibilitychange', pauseWhenHidden);
      window.removeEventListener('keydown', pauseOnEscape);
      window.removeEventListener('pointerdown', noteTouch, true);
      input.setActive(false);
      touch.setVisible(false);
      sound.stopEngine();
    },
  };
};
