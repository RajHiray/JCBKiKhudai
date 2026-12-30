import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Path,
  Plane,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { type GroundPoint, groundPoint } from '#domain/machine/geometry.ts';
import type { CellBlock, SoilGrid } from '#domain/soil/soil-grid.ts';
import { clamp, cosDeg, lerp, sinDeg, toRadians } from '#shared/math.ts';
import { COLOURS, release } from './shapes.ts';

const FIELD_SIZE = 45;
const SEAM = 0.02;
const TEXTURE_METRES = 2;
const SECTION_STEP = 0.025;
/** Hides the hairline gap between the cut and the ground behind it. */
const SECTION_OVERLAP = 0.012;
const SECTION_FROM = -9;
const SECTION_TO = 14;
/** Surface, where the colour stops getting darker, and deep enough to fill an upright phone screen. */
const SECTION_HEIGHTS = [0, -4, -40];

const grass = new Color(COLOURS.grass);
const firmSoil = new Color(COLOURS.firmSoil);
const looseSoil = new Color(COLOURS.looseSoil);

/** Fine speckles, so the ground does not look like plastic. */
const speckles = (): CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = '#e6e6e6';
    context.fillRect(0, 0, 128, 128);
    for (let count = 0; count < 2600; count += 1) {
      const shade = 185 + Math.random() * 70;
      context.fillStyle = `rgb(${shade} ${shade} ${shade})`;
      context.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  return texture;
};

/** Draws the soil grid, the field around it and, in the side view, a cut through the ground at the arm. */
export class TerrainView {
  readonly group = new Group();
  readonly #soil: SoilGrid;
  readonly #stride: number;
  readonly #columns: number;
  readonly #rows: number;
  readonly #geometry = new BufferGeometry();
  readonly #texture = speckles();
  readonly #soilMaterial = new MeshLambertMaterial({ vertexColors: true, map: this.#texture });
  readonly #fieldMaterial = new MeshLambertMaterial({ color: COLOURS.grass, map: this.#texture });
  readonly #section: Mesh;
  readonly #cut = new Plane();

  /** `stride` draws only every so many cells, for slower devices. */
  constructor(soil: SoilGrid, stride: number) {
    this.#soil = soil;
    this.#stride = stride;
    this.#columns = Math.floor((soil.columns - 1) / stride) + 1;
    this.#rows = Math.floor((soil.rows - 1) / stride) + 1;
    this.#buildGround();
    const ground = new Mesh(this.#geometry, this.#soilMaterial);
    ground.receiveShadow = true;
    ground.castShadow = true;
    ground.frustumCulled = false;
    this.#section = this.#buildSection();
    this.group.add(ground, this.#buildField(), this.#section);
    soil.takeChanges();
  }

  /** Redraws the cells that changed since the last frame. */
  update(): void {
    const changed = this.#soil.takeChanges();
    if (changed) this.#draw(changed);
  }

  /** Cuts the ground open along the arm, or closes it again when `swing` is null. Returns the cutting planes. */
  showSection(swing: number | null): readonly Plane[] {
    const planes = swing === null ? [] : [this.#cut];
    this.#soilMaterial.clippingPlanes = planes;
    this.#fieldMaterial.clippingPlanes = planes;
    this.#section.visible = swing !== null;
    if (swing === null) return planes;
    this.#cut.normal.set(-cosDeg(swing), 0, -sinDeg(swing));
    this.#section.rotation.y = toRadians(90 - swing);

    const positions = this.#section.geometry.getAttribute('position');
    const rows = SECTION_HEIGHTS.length;
    for (let index = 0; index < positions.count / rows; index += 1) {
      const reach = SECTION_FROM + index * SECTION_STEP;
      positions.setY(index * rows, this.#drawnHeight(groundPoint(reach, swing)) + SECTION_OVERLAP);
    }
    positions.needsUpdate = true;
    return planes;
  }

  /** Height of the drawn ground at a point, blended between its corners the way the picture is. */
  #drawnHeight({ x, z }: GroundPoint): number {
    const spacing = this.#soil.cellSize * this.#stride;
    const first = this.#soil.centreOf(0);
    const across = (x - first.x) / spacing;
    const along = (z - first.z) / spacing;
    if (across < 0 || along < 0 || across > this.#columns - 1 || along > this.#rows - 1) return 0;
    const column = Math.floor(across);
    const row = Math.floor(along);
    const corner = (right: number, down: number): number =>
      this.#soil.surfaceAt(this.#cellAt(column + right, row + down));
    const near = lerp(corner(0, 0), corner(1, 0), across - column);
    const far = lerp(corner(0, 1), corner(1, 1), across - column);
    return lerp(near, far, along - row);
  }

  dispose(): void {
    release(this.group);
    this.#texture.dispose();
    this.#soilMaterial.dispose();
    this.#fieldMaterial.dispose();
  }

  #cellAt(column: number, row: number): number {
    const limitedColumn = clamp(column, 0, this.#columns - 1) * this.#stride;
    const limitedRow = clamp(row, 0, this.#rows - 1) * this.#stride;
    return limitedRow * this.#soil.columns + limitedColumn;
  }

  #buildGround(): void {
    const count = this.#columns * this.#rows;
    const uv = new Float32Array(count * 2);
    const positions = new Float32Array(count * 3);
    for (let row = 0; row < this.#rows; row += 1) {
      for (let column = 0; column < this.#columns; column += 1) {
        const vertex = row * this.#columns + column;
        const { x, z } = this.#soil.centreOf(this.#cellAt(column, row));
        positions.set([x, 0, z], vertex * 3);
        uv.set([x / TEXTURE_METRES, z / TEXTURE_METRES], vertex * 2);
      }
    }
    const index: number[] = [];
    for (let row = 0; row < this.#rows - 1; row += 1) {
      for (let column = 0; column < this.#columns - 1; column += 1) {
        const corner = row * this.#columns + column;
        const below = corner + this.#columns;
        index.push(corner, below, corner + 1, corner + 1, below, below + 1);
      }
    }
    this.#geometry.setIndex(index);
    this.#geometry.setAttribute('position', new BufferAttribute(positions, 3));
    this.#geometry.setAttribute('normal', new BufferAttribute(new Float32Array(count * 3), 3));
    this.#geometry.setAttribute('color', new BufferAttribute(new Float32Array(count * 3), 3));
    this.#geometry.setAttribute('uv', new BufferAttribute(uv, 2));
    const { columns, rows } = this.#soil;
    this.#draw({ fromColumn: 0, toColumn: columns - 1, fromRow: 0, toRow: rows - 1 });
  }

  #draw({ fromColumn, toColumn, fromRow, toRow }: CellBlock): void {
    const positions = this.#geometry.getAttribute('position');
    const normals = this.#geometry.getAttribute('normal');
    const colours = this.#geometry.getAttribute('color');
    const normal = new Vector3();
    const spacing = this.#soil.cellSize * this.#stride * 2;
    const heightAt = (column: number, row: number): number => this.#soil.surfaceAt(this.#cellAt(column, row));
    const start = (cell: number): number => Math.max(0, Math.floor(cell / this.#stride) - 1);
    const end = (cell: number, limit: number): number =>
      Math.min(limit - 1, Math.ceil(cell / this.#stride) + 1);

    for (let row = start(fromRow); row <= end(toRow, this.#rows); row += 1) {
      for (let column = start(fromColumn); column <= end(toColumn, this.#columns); column += 1) {
        const vertex = row * this.#columns + column;
        positions.setY(vertex, heightAt(column, row));
        normal
          .set(
            (heightAt(column - 1, row) - heightAt(column + 1, row)) / spacing,
            1,
            (heightAt(column, row - 1) - heightAt(column, row + 1)) / spacing,
          )
          .normalize();
        normals.setXYZ(vertex, normal.x, normal.y, normal.z);
        const { r, g, b } = this.#colourOf(this.#cellAt(column, row));
        colours.setXYZ(vertex, r, g, b);
      }
    }
    for (const attribute of [positions, normals, colours]) attribute.needsUpdate = true;
  }

  #colourOf(cell: number): Color {
    if (this.#soil.looseAt(cell) > 0.004) return looseSoil;
    return this.#soil.firmAt(cell) < -0.002 ? firmSoil : grass;
  }

  /** The field outside the grid, with a hole where the grid lies. */
  #buildField(): Mesh {
    const first = this.#soil.centreOf(this.#cellAt(0, 0));
    const last = this.#soil.centreOf(this.#cellAt(this.#columns - 1, this.#rows - 1));
    const outline = new Shape();
    outline.moveTo(-FIELD_SIZE, -FIELD_SIZE);
    outline.lineTo(FIELD_SIZE, -FIELD_SIZE);
    outline.lineTo(FIELD_SIZE, FIELD_SIZE);
    outline.lineTo(-FIELD_SIZE, FIELD_SIZE);
    // The field overlaps the grid slightly, so no sky shows through the seam.
    const [left, right] = [first.x + SEAM, last.x - SEAM];
    const [far, near] = [-first.z - SEAM, -last.z + SEAM];
    const hole = new Path();
    hole.moveTo(left, far);
    hole.lineTo(left, near);
    hole.lineTo(right, near);
    hole.lineTo(right, far);
    outline.holes.push(hole);
    const geometry = new ShapeGeometry(outline);
    geometry.rotateX(toRadians(-90));
    const uv = geometry.getAttribute('uv');
    const positions = geometry.getAttribute('position');
    for (let vertex = 0; vertex < uv.count; vertex += 1) {
      uv.setXY(vertex, positions.getX(vertex) / TEXTURE_METRES, positions.getZ(vertex) / TEXTURE_METRES);
    }
    const field = new Mesh(geometry, this.#fieldMaterial);
    field.receiveShadow = true;
    return field;
  }

  #buildSection(): Mesh {
    const columns = Math.round((SECTION_TO - SECTION_FROM) / SECTION_STEP) + 1;
    const rows = [firmSoil, firmSoil.clone().multiplyScalar(0.55), firmSoil.clone().multiplyScalar(0.5)];
    const positions = new Float32Array(columns * rows.length * 3);
    const colours = new Float32Array(columns * rows.length * 3);
    const index: number[] = [];
    for (let column = 0; column < columns; column += 1) {
      const reach = SECTION_FROM + column * SECTION_STEP;
      const top = column * rows.length;
      rows.forEach((colour, row) => {
        positions.set([reach, SECTION_HEIGHTS[row] ?? 0, 0], (top + row) * 3);
        colours.set(colour.toArray(), (top + row) * 3);
      });
      if (column === columns - 1) continue;
      for (const corner of [top, top + 1]) {
        const beside = corner + rows.length;
        index.push(corner, corner + 1, beside, beside, corner + 1, beside + 1);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setIndex(index);
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('color', new BufferAttribute(colours, 3));
    const section = new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
    section.frustumCulled = false;
    section.visible = false;
    return section;
  }
}
