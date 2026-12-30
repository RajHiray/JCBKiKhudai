import { clamp, tanDeg } from '#shared/math.ts';
import type { GroundPoint } from '../machine/geometry.ts';

export interface SoilArea {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/** Inclusive block of grid cells. */
export interface CellBlock {
  readonly fromColumn: number;
  readonly toColumn: number;
  readonly fromRow: number;
  readonly toRow: number;
}

export interface Cut {
  /** Height removed. */
  readonly thickness: number;
  /** Part of that height that was undisturbed ground. */
  readonly firm: number;
  /** Loose cubic metres produced. */
  readonly volume: number;
}

/** Dug soil takes up more room than it did in the ground. */
export const SWELL = 1.25;

/** Everything the arm can reach. */
const WORK_AREA: SoilArea = { minX: -6.2, maxX: 6.2, minZ: -6.2, maxZ: 0 };
/** Steepest slope loose soil can hold. */
const REPOSE_SLOPE = tanDeg(37);
const NEGLIGIBLE = 1e-4;
const NO_CUT: Cut = { thickness: 0, firm: 0, volume: 0 };

const merge = (one: CellBlock | null, other: CellBlock): CellBlock =>
  one
    ? {
        fromColumn: Math.min(one.fromColumn, other.fromColumn),
        toColumn: Math.max(one.toColumn, other.toColumn),
        fromRow: Math.min(one.fromRow, other.fromRow),
        toRow: Math.max(one.toRow, other.toRow),
      }
    : other;

/**
 * The ground as a grid of heights. Each cell has firm soil, which keeps vertical sides, with loose soil on top,
 * which slumps. Undisturbed ground is at height 0.
 */
export class SoilGrid {
  readonly cellSize = 0.05;
  readonly area: SoilArea;
  readonly columns: number;
  readonly rows: number;
  readonly #firm: Float32Array;
  readonly #loose: Float32Array;
  #changed: CellBlock | null = null;
  #unsettled: CellBlock | null = null;

  constructor(area: SoilArea = WORK_AREA) {
    this.area = area;
    this.columns = Math.round((area.maxX - area.minX) / this.cellSize);
    this.rows = Math.round((area.maxZ - area.minZ) / this.cellSize);
    this.#firm = new Float32Array(this.columns * this.rows);
    this.#loose = new Float32Array(this.columns * this.rows);
  }

  get cellArea(): number {
    return this.cellSize ** 2;
  }

  /** Cell under a point, or null outside the work area. */
  cellAt({ x, z }: GroundPoint): number | null {
    const column = Math.floor((x - this.area.minX) / this.cellSize);
    const row = Math.floor((z - this.area.minZ) / this.cellSize);
    return this.#isInside(column, row) ? row * this.columns + column : null;
  }

  centreOf(cell: number): GroundPoint {
    return {
      x: this.area.minX + ((cell % this.columns) + 0.5) * this.cellSize,
      z: this.area.minZ + (Math.floor(cell / this.columns) + 0.5) * this.cellSize,
    };
  }

  firmAt(cell: number): number {
    return this.#firm[cell] ?? 0;
  }

  looseAt(cell: number): number {
    return this.#loose[cell] ?? 0;
  }

  surfaceAt(cell: number): number {
    return this.firmAt(cell) + this.looseAt(cell);
  }

  heightAt(point: GroundPoint): number {
    const cell = this.cellAt(point);
    return cell === null ? 0 : this.surfaceAt(cell);
  }

  /** Removes everything above `floor` in one cell. */
  cut(cell: number, floor: number): Cut {
    const thickness = this.surfaceAt(cell) - floor;
    if (thickness <= NEGLIGIBLE) return NO_CUT;
    const loose = Math.min(this.looseAt(cell), thickness);
    const firm = thickness - loose;
    this.#loose[cell] = this.looseAt(cell) - loose;
    this.#firm[cell] = this.firmAt(cell) - firm;
    this.#touch(cell);
    return { thickness, firm, volume: (loose + firm * SWELL) * this.cellArea };
  }

  /** Drops loose cubic metres in a heap that is thickest in the middle. */
  deposit(centre: GroundPoint, volume: number, radius: number): void {
    if (volume <= 0) return;
    const shares: { cell: number; share: number }[] = [];
    let total = 0;
    for (let dx = -radius; dx <= radius; dx += this.cellSize) {
      for (let dz = -radius; dz <= radius; dz += this.cellSize) {
        const share = 1 - (dx * dx + dz * dz) / (radius * radius);
        const cell = share > 0 ? this.cellAt({ x: centre.x + dx, z: centre.z + dz }) : null;
        if (cell === null) continue;
        shares.push({ cell, share });
        total += share;
      }
    }
    for (const { cell, share } of shares) {
      this.#loose[cell] = this.looseAt(cell) + (volume * share) / (total * this.cellArea);
      this.#touch(cell);
    }
  }

  /** Lets loose soil slide until its slopes are stable. Each pass moves soil by at most one cell. */
  settle(passes = 4): void {
    for (let pass = 0; pass < passes && this.#unsettled; pass += 1) {
      const block = this.#unsettled;
      this.#unsettled = null;
      this.#slideAll(block, pass % 2 === 0);
    }
  }

  /** Cells changed since the last call, or null. */
  takeChanges(): CellBlock | null {
    const changed = this.#changed;
    this.#changed = null;
    return changed;
  }

  /** Loose cubic metres lying on the ground. */
  looseVolume(): number {
    return this.#loose.reduce((sum, height) => sum + height, 0) * this.cellArea;
  }

  /** Cubic metres of firm ground dug out, measured before it swelled. */
  dugVolume(): number {
    return -this.#firm.reduce((sum, height) => sum + height, 0) * this.cellArea;
  }

  #slideAll({ fromColumn, toColumn, fromRow, toRow }: CellBlock, forward: boolean): void {
    const width = toColumn - fromColumn + 1;
    const count = width * (toRow - fromRow + 1);
    for (let step = 0; step < count; step += 1) {
      const order = forward ? step : count - 1 - step;
      this.#slide(fromColumn + (order % width), fromRow + Math.floor(order / width));
    }
  }

  /** Moves loose soil from one cell to its lowest neighbour when the slope between them is too steep. */
  #slide(column: number, row: number): void {
    const cell = row * this.columns + column;
    const loose = this.looseAt(cell);
    if (loose <= NEGLIGIBLE) return;
    const height = this.surfaceAt(cell);
    let steepest = 0;
    let target = cell;
    for (let nextRow = row - 1; nextRow <= row + 1; nextRow += 1) {
      for (let nextColumn = column - 1; nextColumn <= column + 1; nextColumn += 1) {
        const next = nextRow * this.columns + nextColumn;
        if (next === cell || !this.#isInside(nextColumn, nextRow)) continue;
        const distance = this.cellSize * (nextRow !== row && nextColumn !== column ? Math.SQRT2 : 1);
        const excess = height - this.surfaceAt(next) - REPOSE_SLOPE * distance;
        if (excess > steepest) {
          steepest = excess;
          target = next;
        }
      }
    }
    const moved = Math.min(loose, steepest / 2);
    if (moved <= NEGLIGIBLE) return;
    this.#loose[cell] = loose - moved;
    this.#loose[target] = this.looseAt(target) + moved;
    this.#touch(cell);
    this.#touch(target);
  }

  #isInside(column: number, row: number): boolean {
    return column >= 0 && column < this.columns && row >= 0 && row < this.rows;
  }

  #touch(cell: number): void {
    const column = cell % this.columns;
    const row = Math.floor(cell / this.columns);
    this.#changed = merge(this.#changed, { fromColumn: column, toColumn: column, fromRow: row, toRow: row });
    this.#unsettled = merge(this.#unsettled, {
      fromColumn: clamp(column - 1, 0, this.columns - 1),
      toColumn: clamp(column + 1, 0, this.columns - 1),
      fromRow: clamp(row - 1, 0, this.rows - 1),
      toRow: clamp(row + 1, 0, this.rows - 1),
    });
  }
}
