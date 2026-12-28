import {
  CapsuleGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type Plane,
  RingGeometry,
  SphereGeometry,
} from 'three';
import type { Marker, ZoneMeasure } from '#domain/exercises/exercise.ts';
import { groundPoint } from '#domain/machine/geometry.ts';
import { MACHINE } from '#domain/machine/spec.ts';
import type { Observation } from '#domain/worksite/observation.ts';
import { NO_DIG_ZONE } from '#domain/worksite/worksite.ts';
import { toRadians } from '#shared/math.ts';
import { box, COLOURS, cylinder, release, solid } from './shapes.ts';

const JUST_ABOVE_GROUND = 0.02;
const BESIDE_ARM = 0.2;

const flat = (color: number, opacity = 1): MeshBasicMaterial =>
  new MeshBasicMaterial({
    color,
    opacity,
    transparent: opacity < 1,
    side: DoubleSide,
    depthWrite: opacity === 1,
  });

interface Drawing {
  readonly group: Group;
  /** Follows things that move while the marker stays the same. */
  update?(marker: Marker, observation: Observation): void;
}

const lyingRing = (inner: number, outer: number, colour: number, opacity = 1): Mesh => {
  const ring = new Mesh(new RingGeometry(inner, outer, 48), flat(colour, opacity));
  ring.rotation.x = toRadians(-90);
  ring.position.y = JUST_ABOVE_GROUND;
  return ring;
};

const ZONE_RADIUS: Readonly<Record<ZoneMeasure, readonly [inner: number, outer: number]>> = {
  boom: [2.5, 3.2],
  dipper: [1.3, 2],
  attackAngle: [0.65, 1.15],
  swing: [2, 5.4],
};

/** A coloured slice of a circle that the boom, dipper, bucket or whole arm should point into. */
const drawZone = ({ measure, from, to }: Extract<Marker, { kind: 'zone' }>): Drawing => {
  const [inner, outer] = ZONE_RADIUS[measure];
  const group = new Group();
  if (measure === 'swing') {
    const slice = new Mesh(
      new RingGeometry(inner, outer, 12, 1, toRadians(90 - to), toRadians(to - from)),
      flat(COLOURS.target, 0.55),
    );
    slice.rotation.x = toRadians(-90);
    slice.position.y = JUST_ABOVE_GROUND;
    group.add(slice);
    return { group };
  }
  const slice = new Mesh(
    new RingGeometry(inner, outer, 16, 1, toRadians(from), toRadians(to - from)),
    flat(COLOURS.target, 0.6),
  );
  slice.position.z = BESIDE_ARM;
  group.add(slice);
  return {
    group,
    update: (_, { pose, geometry }) => {
      const centre = {
        boom: MACHINE.boomPivot,
        dipper: geometry.elbow,
        attackAngle: geometry.wrist,
      }[measure];
      const turned = { boom: 0, dipper: pose.boom - 180, attackAngle: -135 }[measure];
      group.rotation.y = toRadians(90 - pose.swing);
      slice.position.set(centre.reach, centre.height, BESIDE_ARM);
      slice.rotation.z = toRadians(turned);
    },
  };
};

/** A row of beads. Beads already passed turn green. */
const drawPath = ({ points }: Extract<Marker, { kind: 'path' }>): Drawing => {
  const beads = new InstancedMesh(new SphereGeometry(0.035, 10, 8), flat(0xffffff), points.length);
  const waiting = new Color(COLOURS.waiting);
  const done = new Color(COLOURS.target);
  points.forEach(({ x, y, z }, index) => {
    beads.setMatrixAt(index, new Matrix4().makeTranslation(x, y, z));
    beads.setColorAt(index, waiting);
  });
  const start = points[0];
  const group = new Group();
  group.add(beads);
  if (start) {
    const mark = new Mesh(new SphereGeometry(0.09, 16, 12), flat(COLOURS.target, 0.7));
    mark.position.set(start.x, start.y, start.z);
    group.add(mark);
  }
  return {
    group,
    update: (marker) => {
      const share = marker.kind === 'path' ? marker.done : 0;
      for (let index = 0; index < points.length; index += 1) {
        beads.setColorAt(index, index < share * points.length ? done : waiting);
      }
      if (beads.instanceColor) beads.instanceColor.needsUpdate = true;
    },
  };
};

const drawSpot = ({ at, radius, isActive }: Extract<Marker, { kind: 'spot' }>): Drawing => {
  const group = new Group();
  group.position.set(at.x, 0, at.z);
  const colour = isActive ? COLOURS.target : COLOURS.waiting;
  group.add(lyingRing(radius * 0.8, radius, colour, isActive ? 1 : 0.45));
  if (isActive) {
    group.add(
      lyingRing(0, 0.04, COLOURS.danger),
      cylinder(0.012, 0.7, solid(COLOURS.steel), [0, 0.35, -radius - 0.08]),
      box([0.02, 0.16, 0.24], flat(COLOURS.danger), [0, 0.62, -radius - 0.2]),
    );
  }
  return { group };
};

const drawPile = ({ at, radius }: Extract<Marker, { kind: 'pile' }>): Drawing => {
  const group = new Group();
  const ring = lyingRing(radius - 0.06, radius, COLOURS.target, 0.9);
  ring.position.set(at.x, JUST_ABOVE_GROUND, at.z);
  group.add(ring);
  return { group };
};

/** The outline to dig in, and the red area next to the stabilisers that must stay whole. */
const drawTrench = ({ from, to, width }: Extract<Marker, { kind: 'trench' }>): Drawing => {
  const group = new Group();
  const line = flat(COLOURS.waiting);
  const middle = -(from + to) / 2;
  for (const side of [-1, 1]) {
    group.add(box([0.03, 0.02, to - from], line, [(side * width) / 2, JUST_ABOVE_GROUND, middle]));
  }
  for (const end of [from, to]) group.add(box([width, 0.02, 0.03], line, [0, JUST_ABOVE_GROUND, -end]));
  const { distance, halfWidth } = NO_DIG_ZONE;
  const red = flat(COLOURS.danger, 0.3);
  group.add(box([2 * halfWidth, 0.01, 0.9], red, [0, JUST_ABOVE_GROUND, 0.45 - distance]));
  return { group };
};

const drawFence = ({ swing, height }: Extract<Marker, { kind: 'fence' }>): Drawing => {
  const group = new Group();
  const wood = solid(0xc98d4a);
  for (let reach = 2.2; reach <= 5; reach += 0.7) {
    const { x, z } = groundPoint(reach, swing);
    group.add(box([0.06, height, 0.06], wood, [x, height / 2, z]));
  }
  const { x, z } = groundPoint(3.6, swing);
  const rail = box([0.04, 0.05, 2.8], wood, [x, height - 0.04, z]);
  rail.rotation.y = toRadians(-swing);
  group.add(rail);
  return { group };
};

const drawPerson = ({ at }: Extract<Marker, { kind: 'person' }>): Drawing => {
  const group = new Group();
  group.position.set(at.x, 0, at.z);
  const body = new Mesh(new CapsuleGeometry(0.2, 0.75, 6, 14), solid(0xff6a13));
  body.position.y = 1.05;
  const head = new Mesh(new SphereGeometry(0.14, 18, 14), solid(0xc68642));
  head.position.y = 1.72;
  const helmet = new Mesh(
    new SphereGeometry(0.16, 18, 10, 0, toRadians(360), 0, toRadians(90)),
    solid(0xffffff),
  );
  helmet.position.y = 1.75;
  const legs = [-0.09, 0.09].map((x) => cylinder(0.08, 0.7, solid(0x27364a), [x, 0.35, 0]));
  group.add(body, head, helmet, ...legs, lyingRing(0.55, 0.7, COLOURS.danger));
  return { group };
};

const draw = (marker: Marker): Drawing | null => {
  switch (marker.kind) {
    case 'zone':
      return drawZone(marker);
    case 'path':
      return drawPath(marker);
    case 'spot':
      return drawSpot(marker);
    case 'pile':
      return drawPile(marker);
    case 'trench':
      return drawTrench(marker);
    case 'fence':
      return drawFence(marker);
    case 'person':
      return drawPerson(marker);
    case 'part':
      return null;
  }
};

const LYING_ON_GROUND: ReadonlySet<Marker['kind']> = new Set(['spot', 'pile', 'trench']);

const cutAway = (group: Group, cuts: readonly Plane[]): void =>
  group.traverse((child) => {
    if (child instanceof Mesh) child.material.clippingPlanes = cuts;
  });

/** Same key means the same drawing can stay. Progress along a path is left out because it changes all the time. */
const keyOf = (marker: Marker): string =>
  JSON.stringify(marker, (name, value) => (name === 'done' ? undefined : value));

/** Shows what the exercise wants the player to see at the site. */
export class MarkersView {
  readonly group = new Group();
  readonly #drawings = new Map<string, Drawing>();

  /** `cuts` are the planes that cut the ground open. Markers lying on the ground are cut away with it. */
  update(markers: readonly Marker[], observation: Observation, cuts: readonly Plane[]): void {
    const wanted = new Map(markers.map((marker) => [keyOf(marker), marker]));
    for (const [key, drawing] of this.#drawings) {
      if (wanted.has(key)) continue;
      release(drawing.group);
      this.#drawings.delete(key);
    }
    for (const [key, marker] of wanted) {
      let drawing = this.#drawings.get(key);
      if (!drawing) {
        const created = draw(marker);
        if (!created) continue;
        drawing = created;
        this.#drawings.set(key, drawing);
        this.group.add(drawing.group);
      }
      drawing.update?.(marker, observation);
      if (LYING_ON_GROUND.has(marker.kind)) cutAway(drawing.group, cuts);
    }
  }
}
