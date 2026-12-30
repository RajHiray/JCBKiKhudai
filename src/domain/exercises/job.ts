import type { Random } from '#shared/random.ts';
import { isMoving, type Observation, TICK } from '../worksite/observation.ts';
import { distanceFromLane } from './digging.ts';
import type { Exercise, ExerciseStatus, Marker, Mistake, Progress, Task } from './exercise.ts';
import { Procedure } from './procedure.ts';
import { type TrenchDefinition, TrenchExercise } from './trench.ts';

export interface SetupDefinition {
  readonly kind: 'setup';
}

/** Name the machine's parts, then set the machine up in the right order. */
export class SetupExercise implements Exercise {
  readonly digging = null;
  readonly #parts: Procedure;
  readonly #steps: Procedure;

  constructor(random: Random) {
    this.#parts = new Procedure('parts', random);
    this.#steps = new Procedure('setup', random);
  }

  gaugeFor(): null {
    return null;
  }

  get procedure(): Procedure {
    return this.#parts.isDone ? this.#steps : this.#parts;
  }

  get status(): ExerciseStatus {
    return this.#steps.isDone ? 'passed' : 'running';
  }

  get progress(): Progress {
    const done = this.#parts.completed.length + this.#steps.completed.length;
    return { done, total: this.#parts.total + this.#steps.total, unit: 'count' };
  }

  get accuracy(): number {
    const { done } = this.progress;
    return done === 0 ? 0 : done / (done + this.#parts.mistakes + this.#steps.mistakes);
  }

  get task(): Task {
    return { key: `procedure.${this.procedure.kind}` };
  }

  get markers(): readonly Marker[] {
    const { part } = this.procedure;
    return part ? [{ kind: 'part', part }] : [];
  }

  update(): readonly Mistake[] {
    return [];
  }
}

export interface JobDefinition {
  readonly kind: 'job';
  readonly trench: TrenchDefinition;
}

type JobPhase = 'setup' | 'trench' | 'lowerBucket' | 'parking' | 'done';

const PHASE_ORDER: readonly JobPhase[] = ['setup', 'trench', 'lowerBucket', 'parking', 'done'];
/** The bucket is parked on firm ground at least this far from the trench, not on the pile. */
const BESIDE_TRENCH = 0.3;
const FIRM_GROUND = 0.1;
const PARKED_SECONDS = 1;

/** A whole job: set up, dig a trench, put the bucket down and park. */
export class JobExercise implements Exercise {
  readonly trench: TrenchExercise;
  readonly #setup: Procedure;
  readonly #parking: Procedure;
  #restingFor = 0;

  constructor({ trench }: JobDefinition, random: Random) {
    this.trench = new TrenchExercise(trench);
    this.#setup = new Procedure('setup', random);
    this.#parking = new Procedure('parking', random);
  }

  gaugeFor(): null {
    return null;
  }

  get phase(): JobPhase {
    if (!this.#setup.isDone) return 'setup';
    if (this.trench.status !== 'passed') return 'trench';
    if (this.#restingFor < PARKED_SECONDS) return 'lowerBucket';
    return this.#parking.isDone ? 'done' : 'parking';
  }

  get procedure(): Procedure | null {
    const { phase } = this;
    if (phase === 'setup') return this.#setup;
    return phase === 'parking' ? this.#parking : null;
  }

  get status(): ExerciseStatus {
    if (this.trench.status === 'failed') return 'failed';
    return this.phase === 'done' ? 'passed' : 'running';
  }

  get progress(): Progress {
    if (this.phase === 'trench') return this.trench.progress;
    return { done: PHASE_ORDER.indexOf(this.phase), total: PHASE_ORDER.length - 1, unit: 'count' };
  }

  get accuracy(): number {
    return this.trench.accuracy;
  }

  get digging(): number {
    return this.trench.digging;
  }

  get task(): Task {
    if (this.phase === 'trench') return this.trench.task;
    return {
      key: this.phase === 'lowerBucket' ? 'lowerToPark' : `procedure.${this.procedure?.kind ?? 'parking'}`,
    };
  }

  get markers(): readonly Marker[] {
    return this.trench.markers;
  }

  update(observation: Observation): readonly Mistake[] {
    if (this.phase === 'trench') return this.trench.update(observation);
    if (this.phase === 'lowerBucket') {
      const isResting =
        observation.contact !== 'none' &&
        !isMoving(observation) &&
        observation.soil.heightAt(observation.teeth) < FIRM_GROUND &&
        distanceFromLane(observation.teeth, this.trench.definition.lane) > BESIDE_TRENCH;
      this.#restingFor = isResting ? this.#restingFor + TICK : 0;
    }
    return [];
  }
}
