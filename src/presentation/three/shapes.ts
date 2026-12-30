import {
  BoxGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  type Material,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  Quaternion,
  Shape,
  Vector3,
} from 'three';
import { toRadians } from '#shared/math.ts';

export const COLOURS = {
  sky: 0xbfd9ea,
  paint: 0xf0a31c,
  darkPaint: 0x2f3338,
  steel: 0x8d949b,
  glass: 0x9fc4d6,
  rubber: 0x1f2124,
  seat: 0x3a3f46,
  ghost: 0x4aa3ff,
  highlight: 0x19d3ff,
  target: 0x2fbf5b,
  waiting: 0xf5d547,
  danger: 0xe5383b,
  water: 0x3d9be0,
  grass: 0x8a9a5b,
  firmSoil: 0x6b4a2e,
  looseSoil: 0x94703f,
} as const;

export const solid = (color: number, roughness = 0.75): MeshStandardMaterial =>
  new MeshStandardMaterial({ color, roughness, metalness: 0.05 });

export type Position = readonly [x: number, y: number, z: number];

const place = <T extends Mesh>(mesh: T, [x, y, z]: Position): T => {
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

export const box = (size: Position, material: Material, at: Position = [0, 0, 0]): Mesh =>
  place(new Mesh(new BoxGeometry(...size), material), at);

/** A round bar. It stands upright unless `turn` lays it on its side across the machine. */
export const cylinder = (
  radius: number,
  length: number,
  material: Material,
  at: Position = [0, 0, 0],
  turn: 'upright' | 'across' = 'upright',
): Mesh => {
  const mesh = place(new Mesh(new CylinderGeometry(radius, radius, length, 20), material), at);
  if (turn === 'across') mesh.rotation.z = toRadians(90);
  return mesh;
};

/** A flat plate cut to an outline, centred on its thickness. */
export const plate = (
  outline: readonly (readonly [x: number, y: number])[],
  thickness: number,
  material: Material,
  z = 0,
): Mesh => {
  const shape = new Shape();
  outline.forEach(([x, y], index) => {
    if (index === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  const geometry = new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geometry.translate(0, 0, -thickness / 2);
  return place(new Mesh(geometry, material), [0, 0, z]);
};

const UP = new Vector3(0, 1, 0);

/** Stretches an upright bar of length 1 between two points. */
export const stretchBetween = (bar: Object3D, from: Vector3, to: Vector3): void => {
  const direction = new Vector3().subVectors(to, from);
  const length = direction.length();
  bar.position.addVectors(from, to).multiplyScalar(0.5);
  bar.scale.set(1, length, 1);
  bar.quaternion.copy(new Quaternion().setFromUnitVectors(UP, direction.divideScalar(length)));
};

/** Frees the graphics memory used by everything inside an object. */
export const release = (object: Object3D): void => {
  object.traverse((child) => {
    if (child instanceof Mesh) child.geometry.dispose();
  });
  object.removeFromParent();
};
