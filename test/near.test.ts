import { describe, expect, it } from 'vitest';
import { allHouses } from '../content/index.ts';
import { createWorld, panelOf } from '../src/index.ts';
import { solidById, solidsAround } from '../src/near.ts';
import { isAround } from '../src/shapes.ts';
import { scene, worldOf } from './helpers.ts';

describe('what is close by', () => {
  it('is found as if one had gone through the whole house, also where doors have been slid', () => {
    for (const file of allHouses) {
      const w = createWorld(scene(file), 1);
      const [width, depth] = file.size.map((v) => v / 100) as [number, number];
      w.movers.forEach((m, i) => {
        const open = (i % 5) / 4;
        Object.assign(panelOf(w, m), { x: m.homeX + m.travelX * open, y: m.homeY + m.travelY * open });
      });
      for (let i = 0; i < 300; i++) {
        // Also right outside, and from no distance at all to more than anybody sees.
        const [x, y, reach] = [((i * 0.618) % 1) * (width + 2) - 1, ((i * 0.755) % 1) * (depth + 2) - 1, ((i * 0.57) % 1) ** 2 * 8];
        const all = w.solids.filter((s) => isAround(s, x, y, reach)).map((s) => s.id);
        const found = solidsAround(w, x, y, reach);
        expect(new Set(found.map((s) => s.id)).size).toBe(found.length);
        expect(
          found.filter((s) => isAround(s, x, y, reach)).map((s) => s.id),
          `${file.id} at ${x}, ${y}`,
        ).toEqual(all);
      }
    }
  });

  it('is looked up anew for a copy of the world', () => {
    const w = worldOf();
    const copy = JSON.parse(JSON.stringify(w)) as typeof w;
    const { id } = w.solids[0]!;
    expect(solidById(copy, id)).toBe(copy.solids[0]);
    expect(solidById(w, id)).toBe(w.solids[0]);
  });
});
