import type { RunResult } from '#domain/exercises/stage-run.ts';
import type { KeyValueStore } from './ports.ts';

export interface StageRecord {
  readonly points: number;
  readonly stars: number;
}

export interface CourseOutline {
  /** Stage ids in the order they are played. */
  readonly stages: readonly number[];
  /** Free Dig opens after this stage. */
  readonly freeDigAfter: number;
}

const KEY = 'jcbkikhudai.progress';

const isCount = (value: unknown, most: number): boolean =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= most;

const isRecord = (value: unknown): value is StageRecord => {
  if (typeof value !== 'object' || value === null) return false;
  const { points, stars } = value as Partial<StageRecord>;
  return isCount(points, 100) && isCount(stars, 3);
};

const readRecords = (text: string | null, stages: readonly number[]): Map<number, StageRecord> => {
  const records = new Map<number, StageRecord>();
  try {
    const saved: unknown = JSON.parse(text ?? '{}');
    if (typeof saved !== 'object' || saved === null) return records;
    for (const stage of stages) {
      const record: unknown = (saved as Record<string, unknown>)[stage];
      if (isRecord(record)) records.set(stage, record);
    }
  } catch {
    // Unreadable progress starts again from the first stage.
  }
  return records;
};

/** Best result per stage, kept on this device. Only passed stages are recorded. */
export class ProgressService {
  readonly #store: KeyValueStore;
  readonly #outline: CourseOutline;
  #records: Map<number, StageRecord>;

  constructor(store: KeyValueStore, outline: CourseOutline) {
    this.#store = store;
    this.#outline = outline;
    this.#records = readRecords(store.read(KEY), outline.stages);
  }

  best(stage: number): StageRecord | null {
    return this.#records.get(stage) ?? null;
  }

  /** A stage opens when the one before it has been passed. */
  isOpen(stage: number): boolean {
    const position = this.#outline.stages.indexOf(stage);
    const previous = this.#outline.stages[position - 1];
    return position === 0 || (previous !== undefined && this.#records.has(previous));
  }

  get isFreeDigOpen(): boolean {
    return this.#records.has(this.#outline.freeDigAfter);
  }

  /** The stage after this one, or null after the last. */
  next(stage: number): number | null {
    return this.#outline.stages[this.#outline.stages.indexOf(stage) + 1] ?? null;
  }

  record(stage: number, { isPassed, score }: RunResult): void {
    const best = this.best(stage)?.points ?? -1;
    if (!isPassed || score.points <= best) return;
    this.#records.set(stage, { points: score.points, stars: score.stars });
    this.#save();
  }

  reset(): void {
    this.#records = new Map();
    this.#save();
  }

  #save(): void {
    this.#store.write(KEY, JSON.stringify(Object.fromEntries(this.#records)));
  }
}
