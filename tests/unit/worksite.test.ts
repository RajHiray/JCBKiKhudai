import { describe, expect, test } from 'vitest';
import { armGeometry, poseForTeeth, worldPoint } from '#domain/machine/geometry.ts';
import { MACHINE } from '#domain/machine/spec.ts';
import { SoilGrid, SWELL } from '#domain/soil/soil-grid.ts';
import type { Observation } from '#domain/worksite/observation.ts';
import { isInsideMachine } from '#domain/worksite/resistance.ts';
import { WaterBucket } from '#domain/worksite/water.ts';
import { Worksite } from '#domain/worksite/worksite.ts';
import { seededRandom } from '#shared/random.ts';
import { hold, poseAt, stageById } from './support.ts';

const HIGH = poseAt({ reach: 3.4, height: 1.2, attackAngle: 30, swing: 0 });

describe('arm', () => {
  test('digs about as deep as the published 4.24 m', () => {
    const { min } = MACHINE.joints.boom;
    const straightDown = armGeometry({ boom: min, dipper: 90 - min, bucket: 0, swing: 0 });
    expect(-straightDown.teeth.height).toBeCloseTo(4.24, 0);
  });

  test('finds joint angles that put the teeth on a target', () => {
    const { teeth, attackAngle } = armGeometry(
      poseAt({ reach: 3.7, height: -0.8, attackAngle: 40, swing: 12 }),
    );
    expect(teeth.reach).toBeCloseTo(3.7, 6);
    expect(teeth.height).toBeCloseTo(-0.8, 6);
    expect(attackAngle).toBeCloseTo(40, 6);
    expect(poseForTeeth({ reach: 7, height: 0, attackAngle: 40, swing: 0 })).toBeNull();
  });
});

describe('movements', () => {
  test.for([
    ['boom', 1, 'raises the teeth', (before: number, after: number) => after > before],
    ['boom', -1, 'lowers the teeth', (before: number, after: number) => after < before],
  ] as const)('%s %i %s', ([joint, command, , isRight]) => {
    const site = new Worksite({ start: HIGH });
    const before = site.look().teeth.y;
    expect(isRight(before, hold(site, { [joint]: command * 0.4 }, 0.5).teeth.y)).toBe(true);
  });

  test('dipper, bucket and swing move the right way', () => {
    const at = (commands: Parameters<typeof hold>[1]) => hold(new Worksite({ start: HIGH }), commands, 0.5);
    const still = at({});
    expect(at({ dipper: 0.5 }).geometry.teeth.reach).toBeGreaterThan(still.geometry.teeth.reach);
    expect(at({ dipper: -0.5 }).geometry.teeth.reach).toBeLessThan(still.geometry.teeth.reach);
    expect(at({ bucket: 0.5 }).geometry.attackAngle).toBeLessThan(still.geometry.attackAngle);
    expect(at({ swing: 0.5 }).teeth.x).toBeGreaterThan(0);
    expect(at({ swing: -0.5 }).teeth.x).toBeLessThan(0);
  });

  test('stop at the end of their travel and take time to slow down', () => {
    const site = new Worksite({ start: HIGH });
    expect(hold(site, { boom: 1 }, 5).pose.boom).toBe(MACHINE.joints.boom.max);
    hold(site, { swing: 1 }, 1);
    const released = site.look().pose.swing;
    expect(hold(site, {}, 2).pose.swing).toBeGreaterThan(released + 5);
  });

  test('practice speed is half of normal speed', () => {
    const turned = (speedScale: number) =>
      hold(new Worksite({ start: HIGH, speedScale }), { swing: 1 }, 2).pose.swing;
    expect(turned(0.5)).toBeCloseTo(turned(1) / 2, 1);
  });

  test('a flicked stick is a jerk and an eased one is not', () => {
    const site = new Worksite({ start: HIGH });
    hold(site, {}, 0.5);
    expect(hold(site, { boom: 0.9 }, 0.5).seen).toContain('jerk');

    const eased = new Worksite({ start: HIGH });
    const seen = Array.from(
      { length: 30 },
      (_, tick) => hold(eased, { boom: (0.9 * tick) / 30 }, 1 / 60).seen,
    );
    expect(seen.flat()).not.toContain('jerk');
  });

  test('the bucket cannot be driven into the machine', () => {
    const site = new Worksite({ start: { boom: 40, dipper: 50, bucket: 70, swing: 0 } });
    const pulled = hold(site, { dipper: -0.6 }, 4);
    expect(pulled.seen).toContain('machineContact');
    expect(pulled.teeth.z).toBeLessThan(-0.9);
  });

  test('moving several joints at once does not get it in either', () => {
    const isInside = ({ geometry, pose }: Observation): boolean =>
      [geometry.teeth, geometry.heel, geometry.wrist].some((point) =>
        isInsideMachine(worldPoint(point, pose.swing)),
      );
    const { start } = stageById(2);
    expect(hold(new Worksite({ start }), { dipper: -0.6, boom: 0.5 }, 3).seen).toContain('machineContact');

    const random = seededRandom(5);
    const push = (): number => random() * 2 - 1;
    let timesInside = 0;
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const site = new Worksite({ start });
      for (let turn = 0; turn < 8; turn += 1) {
        const commands = { boom: push(), dipper: -random(), bucket: push(), swing: push() };
        if (isInside(hold(site, commands, 0.5))) timesInside += 1;
      }
    }
    expect(timesInside).toBe(0);
  });
});

describe('soil', () => {
  test('loose soil slumps while firm sides stay upright', () => {
    const soil = new SoilGrid();
    const centre = { x: 3.025, z: -3.025 };
    soil.deposit(centre, 0.5, 0.2);
    soil.settle(2000);
    const heights = Array.from({ length: 40 }, (_, step) =>
      soil.heightAt({ x: centre.x + step * soil.cellSize, z: centre.z }),
    );
    const steepest = Math.max(...heights.slice(1).map((height, index) => (heights[index] ?? 0) - height));
    expect(steepest / soil.cellSize).toBeLessThan(0.8);
    expect(soil.looseVolume()).toBeCloseTo(0.5, 3);

    const cell = soil.cellAt({ x: 0, z: -3 }) as number;
    soil.cut(cell, -1);
    soil.settle(200);
    expect(soil.surfaceAt(cell)).toBeCloseTo(-1, 5);
  });

  test('none is lost between digging and dumping', () => {
    const site = new Worksite({ start: poseAt({ reach: 4, height: 0.05, attackAngle: 45, swing: 0 }) });
    hold(site, { boom: -0.3 }, 1);
    hold(site, { dipper: -0.5 }, 2.5);
    hold(site, { bucket: 0.8, boom: 0.4 }, 2);
    const carried = hold(site, { boom: 0.4 }, 1);
    expect(carried.load).toBeGreaterThan(0.1);
    const emptied = hold(site, { bucket: -0.9 }, 4);
    expect(emptied.load).toBe(0);
    expect(site.soil.looseVolume()).toBeCloseTo(site.soil.dugVolume() * SWELL, 3);
  });
});

describe('digging', () => {
  test('a cut that is too deep stalls, and boom up with curl frees it', () => {
    const site = new Worksite({ start: poseAt({ reach: 4.2, height: 0.2, attackAngle: 45, swing: 0 }) });
    const stuck = hold(site, { boom: -0.4, dipper: -0.4 }, 6);
    expect(stuck.seen).toContain('stall');
    expect(stuck.teeth.y).toBeGreaterThan(-0.4);
    expect(hold(site, { boom: 0.4, bucket: 0.6 }, 1.5).clearance).toBeGreaterThan(0.3);
  });

  test('a flat bucket only presses on the ground', () => {
    const site = new Worksite({ start: poseAt({ reach: 3.2, height: 0.4, attackAngle: 0, swing: 0 }) });
    const pressed = hold(site, { boom: -0.3 }, 3);
    expect(pressed.contact).toBe('back');
    expect(site.soil.dugVolume()).toBeCloseTo(0, 6);
  });

  test('the arm cannot swing while the bucket is in the ground', () => {
    const site = new Worksite({ start: poseAt({ reach: 3.8, height: 0.05, attackAngle: 50, swing: 0 }) });
    hold(site, { boom: -0.4 }, 1.5);
    const pushed = hold(site, { swing: 0.6 }, 1.5);
    expect(pushed.seen).toContain('sideLoad');
    expect(Math.abs(pushed.pose.swing)).toBeLessThan(2);
  });

  test('a hole next to the stabilisers is reported and a scratch is not', () => {
    const close = poseAt({ reach: 1.85, height: 0.02, attackAngle: 30, swing: 0 });
    const scratched = new Worksite({ start: close });
    expect(hold(scratched, { boom: -0.1, dipper: -0.3 }, 1.5).seen).not.toContain('undermining');

    const dug = new Worksite({ start: close });
    hold(dug, { boom: -0.4 }, 1);
    expect(hold(dug, { boom: -0.2, dipper: -0.5 }, 3).seen).toContain('undermining');
  });

  test('a hole far to the side is not next to the stabilisers', () => {
    const site = new Worksite({ start: poseAt({ reach: 4, height: 0.02, attackAngle: 30, swing: 70 }) });
    const dug = hold(site, { boom: -0.4 }, 1);
    expect(dug.teeth.z).toBeGreaterThan(-1.5);
    expect(dug.teeth.y).toBeLessThan(-0.15);
    expect(dug.seen).not.toContain('undermining');
  });
});

test('water stays in when the arm moves gently and spills when it is jerked', () => {
  const start = poseAt({ reach: 2.9, height: 0.9, attackAngle: -45, swing: -40 });
  const carry = (largest: number, easeSeconds: number): number => {
    const site = new Worksite({ start });
    const water = new WaterBucket();
    for (let tick = 0; tick < 240; tick += 1) {
      const swing = Math.min(largest, (largest * tick) / 60 / easeSeconds);
      water.update(site.step({ boom: 0, dipper: 0, bucket: 0, swing: tick < 180 ? swing : 0 }));
    }
    return water.level;
  };
  expect(carry(0.3, 1.5)).toBeGreaterThan(0.95);
  expect(carry(1, 0.05)).toBeLessThan(0.9);
});
