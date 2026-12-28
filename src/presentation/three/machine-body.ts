import { Group, type Material, type Mesh, type Object3D } from 'three';
import { STICK_SIDES, type Sticks } from '#domain/controls/pattern.ts';
import type { MachinePart } from '#domain/exercises/procedure.ts';
import { toRadians } from '#shared/math.ts';
import { box, COLOURS, cylinder, solid } from './shapes.ts';

const STICK_TILT = 22;

type BodyPart = Exclude<MachinePart, 'boom' | 'dipper' | 'bucket' | 'teeth'>;

/** Everything except the digging arm. The machine points toward positive z, with the arm behind it. */
export class MachineBody {
  readonly group = new Group();
  readonly parts: Readonly<Record<BodyPart, Object3D>>;
  readonly #sticks: Readonly<Record<'left' | 'right', Group>>;

  constructor() {
    const paint = solid(COLOURS.paint, 0.55);
    const dark = solid(COLOURS.darkPaint);
    const steel = solid(COLOURS.steel, 0.4);
    const rubber = solid(COLOURS.rubber, 0.95);

    this.#sticks = { left: this.#buildStick(-0.36), right: this.#buildStick(0.36) };
    const stabilisers = this.#buildStabilisers(paint, dark);
    const frontBucket = new Group();
    frontBucket.add(
      box([2.2, 0.08, 0.7], paint, [0, 0.08, 4.9]),
      box([2.2, 0.75, 0.08], paint, [0, 0.45, 4.55]),
      box([0.14, 0.16, 2.2], paint, [-0.75, 0.85, 3.5]),
      box([0.14, 0.16, 2.2], paint, [0.75, 0.85, 3.5]),
    );
    this.group.add(
      box([1.9, 0.5, 0.35], dark, [0, 0.62, 0.05]),
      box([0.9, 0.5, 3.6], dark, [0, 0.85, 1.9]),
      box([0.95, 0.7, 1.7], paint, [0, 1.35, 3]),
      ...this.#buildWheels(rubber, steel),
      this.#buildCab(paint, dark),
      stabilisers,
      frontBucket,
      this.#sticks.left,
      this.#sticks.right,
    );
    this.parts = {
      stabilisers,
      frontBucket,
      leftStick: this.#sticks.left,
      rightStick: this.#sticks.right,
    };
  }

  /** Tilts the joysticks in the cab the way they are being pushed. */
  update(sticks: Sticks): void {
    for (const side of STICK_SIDES) {
      const { x, y } = sticks[side];
      this.#sticks[side].rotation.set(toRadians(-y * STICK_TILT), 0, toRadians(-x * STICK_TILT));
    }
  }

  #buildStick(x: number): Group {
    const stick = new Group();
    stick.position.set(x, 1.52, 0.5);
    stick.add(
      cylinder(0.018, 0.26, solid(COLOURS.steel), [0, 0.13, 0]),
      cylinder(0.034, 0.13, solid(COLOURS.rubber), [0, 0.29, 0]),
    );
    return stick;
  }

  #buildStabilisers(paint: Material, dark: Material): Group {
    const group = new Group();
    for (const side of [-1, 1]) {
      const leg = box([0.16, 1.15, 0.18], paint, [side * 0.92, 0.6, -0.12]);
      leg.rotation.z = toRadians(side * 14);
      group.add(leg, box([0.42, 0.06, 0.42], dark, [side * 1.06, 0.03, -0.12]));
    }
    return group;
  }

  #buildWheels(rubber: Material, steel: Material): Mesh[] {
    const wheels: Mesh[] = [];
    for (const side of [-1, 1]) {
      for (const [radius, z] of [
        [0.72, 1.05],
        [0.5, 3.5],
      ] as const) {
        wheels.push(
          cylinder(radius, 0.4, rubber, [side * 0.92, radius, z], 'across'),
          cylinder(radius * 0.5, 0.42, steel, [side * 0.92, radius, z], 'across'),
        );
      }
    }
    return wheels;
  }

  /** Open at the back, so the operator sees the arm. */
  #buildCab(paint: Material, dark: Material): Group {
    const cab = new Group();
    const seat = solid(COLOURS.seat, 0.9);
    cab.add(
      box([1.5, 0.06, 1.75], dark, [0, 1.12, 1.1]),
      box([1.6, 0.08, 1.95], paint, [0, 2.95, 1.1]),
      box([0.5, 0.12, 0.45], seat, [0, 1.42, 1.25]),
      box([0.5, 0.6, 0.12], seat, [0, 1.72, 1.52]),
      box([0.16, 0.4, 0.2], dark, [-0.36, 1.32, 0.52]),
      box([0.16, 0.4, 0.2], dark, [0.36, 1.32, 0.52]),
    );
    for (const x of [-0.77, 0.77]) {
      for (const z of [0.2, 2]) cab.add(box([0.045, 1.8, 0.045], dark, [x, 2.03, z]));
    }
    return cab;
  }
}
