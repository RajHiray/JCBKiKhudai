import { PerspectiveCamera, Vector3 } from 'three';
import type { MachinePart } from '#domain/exercises/procedure.ts';
import type { CameraView } from '#domain/exercises/stage-run.ts';
import { groundPoint } from '#domain/machine/geometry.ts';
import { toRadians } from '#shared/math.ts';

interface Shot {
  readonly from: Vector3;
  readonly at: Vector3;
  readonly fieldOfView: number;
}

/** How much of the picture a panel hides, in CSS pixels. */
export interface Covered {
  readonly right: number;
  readonly bottom: number;
}

export const NOTHING_COVERED: Covered = { right: 0, bottom: 0 };

/** The operator's eyes, seated facing the arm. */
const EYES = new Vector3(0, 2.42, 1.12);
/** The operator turns their head partly along with the arm. */
const HEAD_TURN = 0.6;
const SIDE_DISTANCE = 10.5;
/** Metres that must stay visible from left to right in the side view. */
const SIDE_WIDTH = 7;
const FOLLOW_RATE = 6;

const cabShot = (swing: number): Shot => {
  const { x, z } = groundPoint(3.6, swing * HEAD_TURN);
  return { from: EYES, at: new Vector3(x, 0.35, z), fieldOfView: 68 };
};

const sideShot = (swing: number, aspect: number): Shot => {
  const fieldOfView = 34;
  const visibleWidth = 2 * SIDE_DISTANCE * Math.tan(toRadians(fieldOfView / 2)) * aspect;
  const distance = SIDE_DISTANCE * Math.max(1, SIDE_WIDTH / visibleWidth);
  const from = groundPoint(2.4, swing, distance);
  const at = groundPoint(2.4, swing);
  return { from: new Vector3(from.x, 1.5, from.z), at: new Vector3(at.x, 1.05, at.z), fieldOfView };
};

const TOP_SHOT: Shot = {
  from: new Vector3(0, 12.5, -2.3),
  at: new Vector3(0, 0, -2.35),
  fieldOfView: 42,
};

const PART_SHOTS: Readonly<Record<MachinePart, Omit<Shot, 'fieldOfView'>>> = {
  boom: { from: new Vector3(7, 2.6, -2.5), at: new Vector3(0, 1.7, -1.4) },
  dipper: { from: new Vector3(7, 2.6, -2.8), at: new Vector3(0, 1.7, -1.8) },
  bucket: { from: new Vector3(5, 1.8, -4), at: new Vector3(0, 0.9, -2.2) },
  teeth: { from: new Vector3(3.4, 1.4, -3.6), at: new Vector3(0, 0.9, -2) },
  stabilisers: { from: new Vector3(4.2, 1.9, -4.2), at: new Vector3(0, 0.7, 0) },
  frontBucket: { from: new Vector3(5.5, 2.8, 8), at: new Vector3(0, 0.8, 3.4) },
  leftStick: { from: new Vector3(0, 2.45, 1.15), at: new Vector3(0, 1.55, 0.35) },
  rightStick: { from: new Vector3(0, 2.45, 1.15), at: new Vector3(0, 1.55, 0.35) },
};

/** Moves smoothly between the cab, side and top views. */
export class CameraRig {
  readonly camera = new PerspectiveCamera(50, 1, 0.05, 120);
  readonly #at = new Vector3(0, 1, -2);
  #size = { width: 1, height: 1 };
  #covered: Covered = NOTHING_COVERED;
  #hasStarted = false;

  /** Matches the picture to the size of its box on the page, in CSS pixels. */
  resize(width: number, height: number): void {
    this.#size = { width, height };
    this.#covered = NOTHING_COVERED;
    this.camera.clearViewOffset();
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** Moves the picture out from under a panel that covers its right side or its bottom. */
  makeRoom({ right, bottom }: Covered): void {
    if (right === this.#covered.right && bottom === this.#covered.bottom) return;
    this.#covered = { right, bottom };
    const { width, height } = this.#size;
    if (right === 0 && bottom === 0) this.camera.clearViewOffset();
    else this.camera.setViewOffset(width, height, right / 2, bottom / 2, width, height);
  }

  /** Cuts straight to the next shot instead of gliding there. */
  cut(): void {
    this.#hasStarted = false;
  }

  update(view: CameraView, swing: number, part: MachinePart | null, seconds: number): void {
    const { from, at, fieldOfView } = this.#shot(view, swing, part);
    const share = this.#hasStarted ? 1 - Math.exp(-FOLLOW_RATE * seconds) : 1;
    this.#hasStarted = true;
    this.camera.position.lerp(from, share);
    this.#at.lerp(at, share);
    // Looking straight down needs another "up", so that away from the machine is up on the screen.
    this.camera.up.set(0, view === 'top' && !part ? 0 : 1, view === 'top' && !part ? -1 : 0);
    this.camera.lookAt(this.#at);
    if (Math.abs(this.camera.fov - fieldOfView) > 0.01) {
      this.camera.fov += (fieldOfView - this.camera.fov) * share;
      this.camera.updateProjectionMatrix();
    }
  }

  #shot(view: CameraView, swing: number, part: MachinePart | null): Shot {
    if (part) return { ...PART_SHOTS[part], fieldOfView: 45 };
    if (view === 'top') return TOP_SHOT;
    return view === 'cab' ? cabShot(swing) : sideShot(swing, this.camera.aspect);
  }
}
