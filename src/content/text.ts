import type { Movement } from '#domain/controls/movements.ts';
import type { StickDirection, StickSide } from '#domain/controls/pattern.ts';
import type { Gauge, Mistake, PathName, TargetName, TaskKey } from '#domain/exercises/exercise.ts';
import type { ProcedureOption } from '#domain/exercises/procedure.ts';
import type { ScoreCategory } from '#domain/exercises/scoring.ts';

/** What a lesson card says. Stick directions are not written here, because they depend on the player's pattern. */
export interface LessonText {
  readonly name: string;
  readonly goal: string;
  readonly response?: string;
  readonly steps: readonly string[];
  readonly coordination?: string;
  readonly mistake: string;
  readonly tip: string;
}

/**
 * Every word the game shows. A new language is one more object of this type. Words in {braces} are filled in by
 * the game and must be kept.
 */
export interface GameText {
  readonly movements: Readonly<Record<Movement, string>>;
  readonly functions: Readonly<Record<'boom' | 'dipper' | 'bucket' | 'swing', string>>;
  readonly sides: Readonly<Record<StickSide, string>>;
  readonly directions: Readonly<Record<StickDirection, string>>;
  readonly targets: Readonly<Record<TargetName, string>>;
  readonly paths: Readonly<Record<PathName, string>>;
  readonly tasks: Readonly<Record<TaskKey, string>>;
  readonly gauges: Readonly<Record<Gauge['key'], string>>;
  /** Shown for a moment when a mistake is made. */
  readonly mistakes: Readonly<Record<Mistake, string>>;
  /** Advice on the result screen. {times} says how often the mistake was made. */
  readonly fixes: Readonly<Record<Mistake, string>>;
  readonly choices: Readonly<Record<ProcedureOption, string>>;
  readonly categories: Readonly<Record<ScoreCategory, string>>;
  readonly lessons: Readonly<Record<number, LessonText>>;
  readonly screens: Readonly<Record<ScreenTextKey, string>>;
}

export type ScreenTextKey =
  | 'title'
  | 'back'
  | 'continue'
  | 'stage'
  | 'notConfirmed'
  | 'controlQuestion'
  | 'controlHelp'
  | 'controlUnsure'
  | 'answerLeft'
  | 'answerRight'
  | 'answerOther'
  | 'answerUnsure'
  | 'tableTitle'
  | 'tableHelp'
  | 'tableMovement'
  | 'tableStick'
  | 'tableConfirm'
  | 'tableTry'
  | 'tableChange'
  | 'tryOther'
  | 'customTitle'
  | 'customHelp'
  | 'customConflict'
  | 'stickMove'
  | 'inputTitle'
  | 'inputHelp'
  | 'inputKeyboard'
  | 'inputGamepad'
  | 'inputTouch'
  | 'inputBoth'
  | 'inputBothDone'
  | 'inputUsing'
  | 'inputNothingYet'
  | 'kindKeyboard'
  | 'kindGamepad'
  | 'kindTouch'
  | 'mapTitle'
  | 'mapHelp'
  | 'mapLocked'
  | 'freeDig'
  | 'freeDigHelp'
  | 'freeDigLocked'
  | 'settings'
  | 'lessonSticks'
  | 'lessonResponse'
  | 'lessonSteps'
  | 'lessonCoordination'
  | 'lessonMistake'
  | 'lessonTip'
  | 'warmUp'
  | 'watch'
  | 'practise'
  | 'test'
  | 'start'
  | 'warmUpCall'
  | 'warmUpRelease'
  | 'warmUpReleaseWrong'
  | 'warmUpDone'
  | 'warmUpAgain'
  | 'secondsLeft'
  | 'modeWatch'
  | 'modePractise'
  | 'modeTest'
  | 'modeFree'
  | 'viewCab'
  | 'viewSide'
  | 'viewTop'
  | 'pause'
  | 'paused'
  | 'resume'
  | 'restart'
  | 'leave'
  | 'load'
  | 'buckets'
  | 'partQuestion'
  | 'nextStep'
  | 'watchDone'
  | 'passed'
  | 'notYet'
  | 'score'
  | 'fixNext'
  | 'noMistakes'
  | 'again'
  | 'nextStage'
  | 'toMap'
  | 'once'
  | 'times'
  | 'settingsControls'
  | 'settingsChangeControls'
  | 'settingsInput'
  | 'settingsTouch'
  | 'settingsTouchShow'
  | 'settingsTouchAuto'
  | 'settingsTouchAlways'
  | 'settingsTouchNever'
  | 'settingsSize'
  | 'settingsSide'
  | 'settingsBottom'
  | 'settingsVolume'
  | 'settingsDetail'
  | 'settingsDetailHigh'
  | 'settingsDetailLow'
  | 'settingsOpenAll'
  | 'settingsReset'
  | 'settingsResetSure'
  | 'settingsResetDone'
  | 'patternSae'
  | 'patternIso'
  | 'patternCustom'
  | 'safety'
  | 'noGraphics';
