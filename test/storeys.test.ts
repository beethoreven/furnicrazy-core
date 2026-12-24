import { describe, expect, it } from 'vitest';
import { twoStoreys } from '../content/scenes/two_storeys.ts';
import { createMatch, findPath, viewOf } from '../src/index.ts';
import { decoy, kinds, put, rules, run, scene, walk, worldOf } from './helpers.ts';

const house = scene(twoStoreys);
const UP = 2.6;

describe('a house with two storeys', () => {
  it('can be climbed and walked on, by large furniture too', () => {
    for (const kind of ['vacuum', 'pouf', 'fridge']) {
      const w = worldOf(house);
      const b = put(w, kind, 3.3, 1.08, { on: 'living' });
      run(w, 2.6, walk(b, 1, 0));
      expect(b.z, kind).toBeCloseTo(UP);
    }
  });

  it('lets furniture pass under the floor above', () => {
    const w = worldOf(house);
    const b = put(w, 'fridge', 3.8, 3, { on: 'living' });
    run(w, 1.2, walk(b, 0, 1));
    expect(b.z).toBe(0);
    expect(b.y).toBeGreaterThan(5);
  });

  it('drops whoever walks into the hole, and leaves them dizzy', () => {
    const w = worldOf(house);
    const b = put(w, 'pouf', 3.6, 3, { z: UP, on: 'landing_south', turn: -Math.PI / 2 });
    run(w, 2, walk(b, 0, -1));
    expect(b.z).toBeLessThan(UP - 1);
    expect(b.actor!.action?.id).toBe('pouf.dizzy');
  });

  it('hides each storey from the other', () => {
    const w = worldOf(house);
    const below = put(w, 'vacuum', 5, 5, { on: 'living' });
    const above = put(w, 'vacuum', 5, 4.2, { z: UP, on: 'landing_south' });
    const near = decoy(w, 'pouf', 5, 6.2, { z: UP, on: 'landing_south' });
    expect(viewOf(w, rules, below).bodies).toEqual([]);
    expect(viewOf(w, rules, above).bodies.map((b) => b.key)).toEqual([near.id]);
  });

  it('does not let an attack or a push through the floor', () => {
    const w = worldOf(house);
    const a = put(w, 'sofa', 5, 5, { on: 'living' });
    const b = put(w, 'pouf', 5.9, 5, { z: UP, on: 'landing_south' });
    run(w, 2, (_t, i) => [[a, { mx: 0, my: 0, press: i === 0 ? 'attack' : undefined }]]);
    expect(w.bodies).toContain(b);
    expect([b.x, b.y]).toEqual([5.9, 5]);
  });

  it('gets furniture on both storeys at the start', () => {
    const { world } = createMatch(house, rules, ['sofa', 'pouf'], kinds, 4);
    const up = world.bodies.filter((b) => b.z > 2).length;
    expect(up).toBeGreaterThan(2);
    expect(world.bodies.length - up).toBeGreaterThan(2);
  });
});

describe('ways through a house', () => {
  it('lead up the stairs', () => {
    const w = worldOf(house);
    const path = findPath(w, { x: 2.5, y: 8.4, z: 0 }, { x: 10, y: 3, z: UP });
    expect(path.length).toBeGreaterThan(30);
    expect(path.at(-1)).toBeCloseTo(UP);
    let highest = 0;
    for (let i = 5; i < path.length; i += 3) highest = Math.max(highest, Math.abs(path[i]! - path[i - 3]!));
    expect(highest).toBeLessThan(0.51);
  });
});
