import type { Random } from '#shared/random.ts';
import type { Commands } from '../controls/movements.ts';
import type { ArmPose } from '../machine/geometry.ts';
import type { Observation } from '../worksite/observation.ts';
import { Worksite } from '../worksite/worksite.ts';
import { type CyclesDefinition, CyclesExercise, type FillDefinition, FillExercise } from './buckets.ts';
import { type CarryWaterDefinition, CarryWaterExercise } from './carry-water.ts';
import { type Exercise, type ExerciseStatus, isSerious, type Mistake } from './exercise.ts';
import { type FreeDefinition, FreeDigExercise } from './free-dig.ts';
import { type JobDefinition, JobExercise, type SetupDefinition, SetupExercise } from './job.ts';
import { type PathsDefinition, PathsExercise } from './paths.ts';
import type { ProcedureOption } from './procedure.ts';
import { MovementRecord, type Score, type ScoreWeights, scoreRun } from './scoring.ts';
import { type StopsDefinition, StopsExercise } from './stops.ts';
import { type TouchesDefinition, TouchesExercise } from './touches.ts';
import { type TrenchDefinition, TrenchExercise } from './trench.ts';

export type ExerciseDefinition =
  | SetupDefinition
  | StopsDefinition
  | CarryWaterDefinition
  | PathsDefinition
  | TouchesDefinition
  | FillDefinition
  | CyclesDefinition
  | TrenchDefinition
  | JobDefinition
  | FreeDefinition;

export type CameraView = 'cab' | 'side' | 'top';

export interface StageDefinition {
  readonly id: number;
  readonly exercise: ExerciseDefinition;
  /** Shorter version to watch, when the whole exercise would take too long. */
  readonly example?: ExerciseDefinition;
  readonly start: ArmPose;
  readonly camera: CameraView;
  /** The player may not change the view. */
  readonly isCameraFixed?: boolean;
  readonly weights: ScoreWeights;
  readonly parSeconds: number;
  /** A test ends when more exercise mistakes than this are made. */
  readonly allowedMistakes: number;
}

export type RunMode = 'watch' | 'practise' | 'test' | 'free';

const SPEED: Readonly<Record<RunMode, number>> = { watch: 0.7, practise: 0.5, test: 1, free: 1 };

/** Slips in handling lower the score but do not end a test. */
const HANDLING: readonly Mistake[] = ['jerk', 'impact', 'stall'];

export interface RunResult {
  readonly isPassed: boolean;
  readonly score: Score;
  readonly seconds: number;
  /** The mistake to work on first, with how often it was made. */
  readonly fixNext: { readonly mistake: Mistake; readonly count: number } | null;
}

const createExercise = (definition: ExerciseDefinition, random: Random): Exercise => {
  switch (definition.kind) {
    case 'setup':
      return new SetupExercise(random);
    case 'stops':
      return new StopsExercise(definition);
    case 'carryWater':
      return new CarryWaterExercise(definition);
    case 'paths':
      return new PathsExercise(definition);
    case 'touches':
      return new TouchesExercise(definition);
    case 'fill':
      return new FillExercise(definition);
    case 'cycles':
      return new CyclesExercise(definition);
    case 'trench':
      return new TrenchExercise(definition);
    case 'job':
      return new JobExercise(definition, random);
    case 'free':
      return new FreeDigExercise();
  }
};

/** One attempt at a stage: the machine, the exercise and the mistakes made so far. */
export class StageRun {
  readonly stage: StageDefinition;
  readonly mode: RunMode;
  readonly exercise: Exercise;
  readonly #site: Worksite;
  readonly #movement = new MovementRecord();
  readonly #mistakes: Mistake[] = [];
  #latest: Observation;
  #isGivenUp = false;

  constructor(stage: StageDefinition, mode: RunMode, random: Random) {
    this.stage = stage;
    this.mode = mode;
    const definition = mode === 'watch' ? (stage.example ?? stage.exercise) : stage.exercise;
    this.exercise = createExercise(definition, random);
    this.#site = new Worksite({ start: stage.start, speedScale: SPEED[mode] });
    this.#latest = this.#site.look();
  }

  get observation(): Observation {
    return this.#latest;
  }

  get mistakes(): readonly Mistake[] {
    return this.#mistakes;
  }

  /** Advances the run by one TICK and returns the mistakes made in it. */
  step(commands: Commands): readonly Mistake[] {
    if (this.status !== 'running') return [];
    this.#latest = this.#site.step(commands);
    this.#movement.update(this.#latest);
    const mistakes = [...this.#latest.events, ...this.exercise.update(this.#latest)];
    this.#mistakes.push(...mistakes);
    return mistakes;
  }

  /** Answers the question on screen. Returns whether it was right. */
  answer(option: ProcedureOption): boolean {
    const { procedure } = this.exercise;
    if (!procedure || this.status !== 'running') return false;
    const isRight = procedure.choose(option);
    if (!isRight) this.#mistakes.push(procedure.kind === 'parts' ? 'wrongPart' : 'wrongStep');
    return isRight;
  }

  /** Ends the run early. */
  giveUp(): void {
    this.#isGivenUp = true;
  }

  get status(): ExerciseStatus {
    if (this.#isGivenUp) return 'failed';
    if (this.mode === 'test') {
      const counted = this.#mistakes.filter((mistake) => !HANDLING.includes(mistake)).length;
      if (this.#mistakes.some(isSerious) || counted > this.stage.allowedMistakes) return 'failed';
    }
    return this.exercise.status;
  }

  /** Null until the run has ended. */
  get result(): RunResult | null {
    const { status } = this;
    if (status === 'running') return null;
    const { progress, accuracy, digging } = this.exercise;
    const seconds = this.#latest.time;
    const isPassed = status === 'passed';
    const score = scoreRun({
      isPassed,
      progress: progress.total === 0 ? 0 : progress.done / progress.total,
      accuracy,
      digging,
      movement: this.#movement,
      mistakes: this.#mistakes,
      seconds,
      parSeconds: this.stage.parSeconds,
      weights: this.stage.weights,
    });
    return { isPassed, score, seconds, fixNext: this.#worstMistake() };
  }

  /** Serious mistakes come first, then whatever happened most often. */
  #worstMistake(): RunResult['fixNext'] {
    const counts = new Map<Mistake, number>();
    for (const mistake of this.#mistakes) counts.set(mistake, (counts.get(mistake) ?? 0) + 1);
    const rank = ([mistake, count]: [Mistake, number]): number =>
      isSerious(mistake) ? 1000 + count : HANDLING.includes(mistake) ? count / 10 : count;
    const [worst] = [...counts].sort((a, b) => rank(b) - rank(a));
    return worst ? { mistake: worst[0], count: worst[1] } : null;
  }
}
