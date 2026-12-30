import { clamp, lerp, sinDeg, toRadians } from '#shared/math.ts';
import { type PlanePoint, type WorldPoint, worldPoint } from '../machine/geometry.ts';
import type { Observation } from '../worksite/observation.ts';
import {
  type Exercise,
  type ExerciseStatus,
  type Marker,
  type Mistake,
  type PathName,
  type Progress,
  RunningAverage,
  type Task,
} from './exercise.ts';

export interface PathDefinition {
  readonly name: PathName;
  /**
   * What the first number of each point means. 'arm' is reach in metres with the arm straight behind the machine.
   * 'swing' is the swing angle in degrees. The second number is always height in metres.
   */
  readonly plane: 'arm' | 'swing';
  readonly points: readonly (readonly [along: number, height: number])[];
  /** Furthest the teeth may stray, in metres. */
  readonly tolerance: number;
}

export interface PathsDefinition {
  readonly kind: 'paths';
  readonly paths: readonly PathDefinition[];
}

/** Distance from the swing post at which swing paths are drawn and measured. */
export const SWING_PATH_REACH = 3.5;
/** Raising the boom also moves the teeth in and out, so swing paths allow this much either way. */
const SWING_PATH_DEPTH = 0.8;
const SEARCH_BACK = 0.05;
const SEARCH_AHEAD = 0.4;
const SEARCH_STEP = 0.01;
const NEARLY_DONE = 0.03;

/** A path measured in metres, so progress along it can be compared with distance from it. */
class MeasuredPath {
  readonly length: number;
  readonly #definition: PathDefinition;
  readonly #corners: readonly PlanePoint[];
  readonly #distances: readonly number[];

  constructor(definition: PathDefinition) {
    this.#definition = definition;
    this.#corners = definition.points.map(([along, height]) => ({ reach: this.#metres(along), height }));
    let total = 0;
    this.#distances = this.#corners.map((corner, index) => {
      const previous = this.#corners[index - 1] ?? corner;
      total += Math.hypot(corner.reach - previous.reach, corner.height - previous.height);
      return total;
    });
    this.length = total;
  }

  /** Position after `travelled` metres. `reach` holds metres along the path's first axis. */
  at(travelled: number): PlanePoint {
    const distance = clamp(travelled, 0, this.length);
    const next = Math.max(
      1,
      this.#distances.findIndex((end) => end >= distance),
    );
    const from = this.#corners[next - 1] as PlanePoint;
    const to = this.#corners[next] as PlanePoint;
    const start = this.#distances[next - 1] as number;
    const share = clamp((distance - start) / ((this.#distances[next] as number) - start), 0, 1);
    return { reach: lerp(from.reach, to.reach, share), height: lerp(from.height, to.height, share) };
  }

  distanceTo(point: PlanePoint, { geometry, pose }: Observation): number {
    const { teeth } = geometry;
    if (this.#definition.plane === 'swing') {
      const tooNearOrFar = Math.max(0, Math.abs(teeth.reach - SWING_PATH_REACH) - SWING_PATH_DEPTH);
      return Math.hypot(this.#metres(pose.swing) - point.reach, teeth.height - point.height, tooNearOrFar);
    }
    return Math.hypot(
      teeth.reach - point.reach,
      teeth.height - point.height,
      teeth.reach * sinDeg(pose.swing),
    );
  }

  toWorld(point: PlanePoint): WorldPoint {
    if (this.#definition.plane === 'arm') return worldPoint(point, 0);
    const swing = point.reach / toRadians(SWING_PATH_REACH);
    return worldPoint({ reach: SWING_PATH_REACH, height: point.height }, swing);
  }

  #metres(along: number): number {
    return this.#definition.plane === 'swing' ? along * toRadians(SWING_PATH_REACH) : along;
  }
}

/** Move the teeth along a drawn line. Leaving the line means starting it again. */
export class PathsExercise implements Exercise {
  readonly digging = null;
  readonly procedure = null;
  readonly #definitions: readonly PathDefinition[];
  readonly #accuracy = new RunningAverage();
  #done = 0;
  #path: MeasuredPath | null = null;
  #isFollowing = false;
  #travelled = 0;

  constructor({ paths }: PathsDefinition) {
    this.#definitions = paths;
    this.#startPath();
  }

  gaugeFor(): null {
    return null;
  }

  get current(): PathDefinition | null {
    return this.#definitions[this.#done] ?? null;
  }

  get isFollowing(): boolean {
    return this.#isFollowing;
  }

  /** Point on the path a little ahead of the teeth, for the operator to aim at. */
  aimPoint(ahead: number): PlanePoint | null {
    return this.#path?.at(this.#isFollowing ? this.#travelled + ahead : 0) ?? null;
  }

  get status(): ExerciseStatus {
    return this.#path ? 'running' : 'passed';
  }

  get progress(): Progress {
    return { done: this.#done, total: this.#definitions.length, unit: 'count' };
  }

  get accuracy(): number {
    return this.#accuracy.value;
  }

  get task(): Task {
    const { name } = this.current ?? (this.#definitions.at(-1) as PathDefinition);
    return this.#isFollowing ? { key: `follow.${name}` } : { key: 'goToStart', values: { path: name } };
  }

  get markers(): readonly Marker[] {
    const path = this.#path;
    if (!path) return [];
    const steps = Math.max(2, Math.ceil(path.length / 0.1));
    const points = Array.from({ length: steps + 1 }, (_, step) =>
      path.toWorld(path.at((path.length * step) / steps)),
    );
    return [{ kind: 'path', points, done: this.#travelled / path.length }];
  }

  update(observation: Observation): readonly Mistake[] {
    const path = this.#path;
    const definition = this.current;
    if (!path || !definition) return [];
    if (!this.#isFollowing) {
      this.#isFollowing = path.distanceTo(path.at(0), observation) < definition.tolerance * 0.7;
      return [];
    }

    const { travelled, distance } = this.#closest(path, observation);
    if (distance > definition.tolerance) {
      this.#isFollowing = false;
      this.#travelled = 0;
      return ['offLine'];
    }
    this.#accuracy.add(1 - distance / definition.tolerance);
    this.#travelled = Math.max(this.#travelled, travelled);
    if (this.#travelled >= path.length - NEARLY_DONE) {
      this.#done += 1;
      this.#startPath();
    }
    return [];
  }

  /** Looks only near the last position, so a path that crosses itself is followed in order. */
  #closest(path: MeasuredPath, observation: Observation): { travelled: number; distance: number } {
    let best = { travelled: this.#travelled, distance: Number.POSITIVE_INFINITY };
    const from = Math.max(0, this.#travelled - SEARCH_BACK);
    for (let travelled = from; travelled <= this.#travelled + SEARCH_AHEAD; travelled += SEARCH_STEP) {
      const distance = path.distanceTo(path.at(travelled), observation);
      if (distance < best.distance) best = { travelled, distance };
    }
    return best;
  }

  #startPath(): void {
    this.#path = this.current ? new MeasuredPath(this.current) : null;
    this.#isFollowing = false;
    this.#travelled = 0;
  }
}
