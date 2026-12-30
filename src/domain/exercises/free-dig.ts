import type { Observation } from '../worksite/observation.ts';
import { Bucketful } from './digging.ts';
import type { Exercise, Marker, Mistake, Progress, Task } from './exercise.ts';

export interface FreeDefinition {
  readonly kind: 'free';
}

/** An open field with nothing to pass. It only counts the buckets dug. */
export class FreeDigExercise implements Exercise {
  readonly status = 'running';
  readonly accuracy = 0;
  readonly digging = null;
  readonly procedure = null;
  readonly task: Task = { key: 'freeDig' };
  readonly markers: readonly Marker[] = [];
  readonly #bucketful = new Bucketful();
  #buckets = 0;

  gaugeFor(): null {
    return null;
  }

  get progress(): Progress {
    return { done: this.#buckets, total: 0, unit: 'count' };
  }

  update(observation: Observation): readonly Mistake[] {
    if (this.#bucketful.update(observation) === 'lifted') this.#buckets += 1;
    return [];
  }
}
