import { clamp, mean, progressBetween } from '#shared/math.ts';
import { groundPoint } from '../machine/geometry.ts';
import type { SoilGrid } from '../soil/soil-grid.ts';
import type { Observation } from '../worksite/observation.ts';
import { Bucketful, type DigLane, distanceFromLane, type PileSpot } from './digging.ts';
import {
  type Exercise,
  type ExerciseStatus,
  type Marker,
  type Mistake,
  type Progress,
  RunningAverage,
  type Task,
} from './exercise.ts';

export interface TrenchDefinition {
  readonly kind: 'trench';
  readonly lane: DigLane;
  readonly pile: PileSpot;
  readonly depth: number;
  /** The floor may be this much higher or lower than the depth. */
  readonly within: number;
  /** Soil must lie at least this far from the edge. */
  readonly setback: number;
}

export interface TrenchSurvey {
  /** Share of the floor that has reached the depth. */
  readonly deepEnough: number;
  /** Share of the floor dug below the allowed depth. */
  readonly tooDeep: number;
  /** Average share of the depth dug so far. */
  readonly dug: number;
  /** Average distance of the floor from the target depth, in metres. */
  readonly unevenness: number;
  /** Loose cubic metres lying too close to the edge. */
  readonly nearEdge: number;
}

const FLOOR_NEEDED = 0.92;
const TOO_DEEP_LIMIT = 0.12;
const NEAR_EDGE_LIMIT = 0.06;
/** The bucket cannot reach the last few centimetres beside each wall, so they are not measured. */
const WALL_MARGIN = 0.05;
const CLEAR_OF_TRENCH = 0.3;
const SURVEY_EVERY_TICKS = 20;

const laneCells = (soil: SoilGrid, { from, to, width }: DigLane, margin: number): number[] => {
  const cells: number[] = [];
  const half = width / 2 - margin;
  for (let distance = from + margin; distance <= to - margin; distance += soil.cellSize) {
    for (let x = -half; x <= half; x += soil.cellSize) {
      const cell = soil.cellAt({ x, z: -distance });
      if (cell !== null) cells.push(cell);
    }
  }
  return cells;
};

export const surveyTrench = (soil: SoilGrid, definition: TrenchDefinition): TrenchSurvey => {
  const { lane, depth, within, setback } = definition;
  const depths = laneCells(soil, lane, WALL_MARGIN).map((cell) => -soil.surfaceAt(cell));
  const share = (matches: (dug: number) => boolean): number =>
    mean(depths.map((dug) => Number(matches(dug))));

  let nearEdge = 0;
  const around = { from: lane.from - setback, to: lane.to + setback, width: lane.width + 2 * setback };
  for (const cell of laneCells(soil, around, 0)) {
    const distance = distanceFromLane(soil.centreOf(cell), lane);
    if (distance > 0 && distance < setback) nearEdge += soil.looseAt(cell) * soil.cellArea;
  }
  return {
    deepEnough: share((dug) => dug >= depth - within),
    tooDeep: share((dug) => dug > depth + within),
    dug: mean(depths.map((dug) => clamp(dug / depth, 0, 1))),
    unevenness: mean(depths.map((dug) => Math.abs(dug - depth))),
    nearEdge,
  };
};

/** Dig a level trench and keep the soil away from its edge. */
export class TrenchExercise implements Exercise {
  readonly procedure = null;
  readonly definition: TrenchDefinition;
  readonly #bucketful = new Bucketful();
  readonly #fills = new RunningAverage();
  #survey: TrenchSurvey = { deepEnough: 0, tooDeep: 0, dug: 0, unevenness: 0, nearEdge: 0 };
  #ticks = 0;
  #isNearEdgeReported = false;

  constructor(definition: TrenchDefinition) {
    this.definition = definition;
  }

  gaugeFor(): null {
    return null;
  }

  get survey(): TrenchSurvey {
    return this.#survey;
  }

  get status(): ExerciseStatus {
    const { deepEnough, tooDeep, nearEdge } = this.#survey;
    if (tooDeep > TOO_DEEP_LIMIT) return 'failed';
    return deepEnough >= FLOOR_NEEDED && nearEdge <= NEAR_EDGE_LIMIT ? 'passed' : 'running';
  }

  get progress(): Progress {
    return { done: Math.floor(this.#survey.dug * 100), total: 100, unit: 'percent' };
  }

  get accuracy(): number {
    return clamp(1 - this.#survey.unevenness / (2 * this.definition.within), 0, 1);
  }

  get digging(): number {
    return progressBetween(0.4, 0.95, this.#fills.value);
  }

  get task(): Task {
    const depth = Math.round(this.definition.depth * 100);
    if (this.#bucketful.isCarrying) return { key: 'dumpOnPile' };
    if (this.#survey.nearEdge > NEAR_EDGE_LIMIT) return { key: 'moveSoilBack' };
    return this.#survey.dug > 0.85
      ? { key: 'levelFloor', values: { depth } }
      : { key: 'digTrench', values: { depth } };
  }

  get markers(): readonly Marker[] {
    const { lane, pile } = this.definition;
    return [
      { kind: 'trench', ...lane },
      { kind: 'pile', at: groundPoint(pile.reach, pile.swing), radius: pile.radius },
    ];
  }

  update(observation: Observation): readonly Mistake[] {
    if (this.#bucketful.update(observation) === 'lifted') this.#fills.add(this.#bucketful.fill);
    this.#ticks += 1;
    if (this.#ticks % SURVEY_EVERY_TICKS !== 0 || observation.clearance < CLEAR_OF_TRENCH) return [];

    this.#survey = surveyTrench(observation.soil, this.definition);
    const mistakes: Mistake[] = [];
    if (this.#survey.tooDeep > TOO_DEEP_LIMIT) mistakes.push('tooDeep');
    const isNearEdge = this.#survey.nearEdge > NEAR_EDGE_LIMIT;
    if (isNearEdge && !this.#isNearEdgeReported) mistakes.push('nearEdge');
    this.#isNearEdgeReported = isNearEdge;
    return mistakes;
  }
}
