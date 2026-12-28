import { ConeGeometry, Group, Mesh, type MeshStandardMaterial, type Object3D, Vector3 } from 'three';
import { type ArmPose, armGeometry, BUCKET_PROFILE, type PlanePoint } from '#domain/machine/geometry.ts';
import { MACHINE } from '#domain/machine/spec.ts';
import { cosDeg, sinDeg, toRadians } from '#shared/math.ts';
import { box, COLOURS, cylinder, plate, solid, stretchBetween } from './shapes.ts';

export interface BucketContents {
  readonly kind: 'soil' | 'water';
  /** 0..1. */
  readonly share: number;
}

const TEETH = 5;
const RAM_BARREL = 0.75;

/** A point on a link: `along` its direction and to the `side` turned 90 degrees up from it. */
const onLink = (from: PlanePoint, direction: number, along: number, side: number): Vector3 =>
  new Vector3(
    from.reach + cosDeg(direction) * along - sinDeg(direction) * side,
    from.height + sinDeg(direction) * along + cosDeg(direction) * side,
    0,
  );

/** A hydraulic cylinder drawn between two points of the arm. */
class Ram {
  readonly group = new Group();
  readonly #barrel: Mesh;
  readonly #rod: Mesh;

  constructor(barrel: MeshStandardMaterial, rod: MeshStandardMaterial) {
    this.#barrel = cylinder(0.065, 1, barrel);
    this.#rod = cylinder(0.035, 1, rod);
    this.group.add(this.#barrel, this.#rod);
  }

  update(from: Vector3, to: Vector3): void {
    const length = from.distanceTo(to);
    stretchBetween(this.#rod, from, to);
    stretchBetween(this.#barrel, from, from.clone().lerp(to, Math.min(0.9, RAM_BARREL / length)));
  }
}

/**
 * The digging arm. Inside `group`, x is reach and y is height, so the drawing uses the same numbers as the
 * simulation. Turning the group swings the arm.
 */
export class ArmModel {
  readonly group = new Group();
  readonly parts: Readonly<Record<'boom' | 'dipper' | 'bucket' | 'teeth', Object3D>>;
  readonly #boom = new Group();
  readonly #dipper = new Group();
  readonly #bucket = new Group();
  readonly #paint = solid(COLOURS.paint, 0.55);
  readonly #steel = solid(COLOURS.steel, 0.4);
  readonly #contents = solid(COLOURS.looseSoil, 0.95);
  readonly #fill: Mesh;
  readonly #boomRam = new Ram(this.#paint, this.#steel);
  readonly #dipperRam = new Ram(this.#paint, this.#steel);
  readonly #bucketRam = new Ram(this.#paint, this.#steel);

  constructor() {
    const { boomPivot, boomLength, dipperLength } = MACHINE;
    const post = box([0.42, 0.75, 0.42], solid(COLOURS.darkPaint), [0.12, 0.62, 0]);
    this.#boom.position.set(boomPivot.reach, boomPivot.height, 0);
    this.#dipper.position.set(boomLength, 0, 0);
    this.#bucket.position.set(dipperLength, 0, 0);

    const boomBeam = plate(
      [
        [-0.1, -0.12],
        [-0.1, 0.12],
        [1.2, 0.46],
        [1.75, 0.46],
        [2.98, 0.13],
        [2.98, -0.12],
        [1.65, 0.16],
        [1.25, 0.16],
      ],
      0.24,
      this.#paint,
    );
    const dipperBeam = plate(
      [
        [-0.42, 0.02],
        [-0.42, 0.18],
        [0.1, 0.24],
        [1.82, 0.09],
        [1.82, -0.09],
        [0.05, -0.14],
      ],
      0.2,
      this.#paint,
    );
    const teeth = this.#buildTeeth();
    const { shell, fill } = this.#buildBucket();
    this.#fill = fill;
    const pin = cylinder(0.1, 0.34, this.#steel, [boomLength, 0, 0]);
    pin.rotation.x = toRadians(90);
    this.#boom.add(boomBeam, pin, this.#dipper);
    this.#dipper.add(dipperBeam, this.#bucket);
    this.#bucket.add(shell, fill, teeth);
    this.group.add(post, this.#boom, this.#boomRam.group, this.#dipperRam.group, this.#bucketRam.group);
    this.parts = { boom: boomBeam, dipper: dipperBeam, bucket: shell, teeth };
  }

  /** Draws the arm as a see-through demonstration. */
  setGhost(isGhost: boolean): void {
    for (const [material, colour] of [
      [this.#paint, COLOURS.paint],
      [this.#steel, COLOURS.steel],
    ] as const) {
      material.color.setHex(isGhost ? COLOURS.ghost : colour);
      material.transparent = isGhost;
      material.opacity = isGhost ? 0.55 : 1;
    }
  }

  update(pose: ArmPose, contents: BucketContents): void {
    this.group.rotation.y = toRadians(90 - pose.swing);
    this.#boom.rotation.z = toRadians(pose.boom);
    this.#dipper.rotation.z = toRadians(pose.dipper - 180);
    this.#bucket.rotation.z = toRadians(-pose.bucket);

    this.#fill.visible = contents.share > 0.02;
    this.#fill.scale.set(1, Math.max(0.05, Math.min(1, contents.share)), 1);
    this.#contents.color.setHex(contents.kind === 'water' ? COLOURS.water : COLOURS.looseSoil);

    const { elbow, wrist, dipperDirection, bucketDirection } = armGeometry(pose);
    const { boomPivot } = MACHINE;
    this.#boomRam.update(new Vector3(0.28, 0.42, 0), onLink(boomPivot, pose.boom, 1.25, 0.14));
    this.#dipperRam.update(
      onLink(boomPivot, pose.boom, 1.35, 0.56),
      onLink(elbow, dipperDirection, -0.38, 0.1),
    );
    this.#bucketRam.update(
      onLink(elbow, dipperDirection, 0.2, 0.3),
      onLink(wrist, bucketDirection, 0.06, 0.24),
    );
  }

  #buildTeeth(): Group {
    const teeth = new Group();
    const { radius, width } = MACHINE.bucket;
    for (let index = 0; index < TEETH; index += 1) {
      const tooth = new Mesh(new ConeGeometry(0.035, 0.2, 8), this.#steel);
      tooth.position.set(radius - 0.07, 0.05, (index / (TEETH - 1) - 0.5) * (width - 0.08));
      tooth.rotation.z = toRadians(-125);
      tooth.castShadow = true;
      teeth.add(tooth);
    }
    return teeth;
  }

  /** The side plates and the curved shell, plus the soil or water lying in it. */
  #buildBucket(): { shell: Group; fill: Mesh } {
    const { teeth, heel, back } = BUCKET_PROFILE;
    const { width } = MACHINE.bucket;
    const lip = teeth.along - 0.1;
    const outline = [
      [0, -0.02],
      [lip, 0.02],
      [teeth.along - 0.02, 0.03],
      [heel.along, heel.out],
      [back.along, back.out],
      [-0.06, 0.16],
    ] as const;
    const shell = new Group();
    for (const side of [-1, 1]) {
      shell.add(plate(outline, 0.025, this.#paint, (side * width) / 2));
    }
    const rim = outline.slice(2);
    rim.slice(1).forEach(([x, y], index) => {
      const [fromX, fromY] = rim[index] as readonly [number, number];
      const length = Math.hypot(x - fromX, y - fromY);
      const wall = box([length + 0.02, 0.03, width], this.#paint, [(x + fromX) / 2, (y + fromY) / 2, 0]);
      wall.rotation.z = Math.atan2(y - fromY, x - fromX);
      shell.add(wall);
    });
    // Scaling this from its deepest side makes the bucket look fuller.
    const fill = plate(
      [
        [lip - 0.06, -0.33],
        [heel.along, -0.03],
        [back.along, -0.03],
        [0.02, -0.22],
        [0.06, -0.36],
      ],
      width - 0.05,
      this.#contents,
    );
    fill.position.y = heel.out;
    return { shell, fill };
  }
}
