import { describe, expect, it } from 'vitest';
import type { World } from '../src/index.ts';
import { decoy, house, kinds, put, run, walk, worldOf } from './helpers.ts';

const ways: [name: string, mx: number, my: number][] = [
  ['from the left', 1, 0],
  ['from the right', -1, 0],
  ['from above', 0, 1],
  ['from below', 0, -1],
  ['diagonally', 1, 1],
  ['diagonally back', -1, 1],
];

describe('pushing', () => {
  for (const [name, mx, my] of ways) {
    it(`goes the way it is pushed, ${name}`, () => {
      for (const pusher of kinds) {
        for (const pushed of kinds) {
          const w = worldOf();
          const l = Math.hypot(mx, my);
          const turn = Math.atan2(my, mx);
          const p = put(w, pusher, 6 - (mx / l) * 2.2, 5 - (my / l) * 2.2, { turn });
          const d = decoy(w, pushed, 6, 5, { turn });
          run(w, 1.6, walk(p, mx, my));
          const along = ((d.x - 6) * mx + (d.y - 5) * my) / l;
          const across = Math.abs((d.x - 6) * my - (d.y - 5) * mx) / l;
          expect(along, `${pusher} pushes ${pushed}`).toBeGreaterThan(0.3);
          expect(across, `${pusher} pushes ${pushed}, sideways`).toBeLessThan(0.05);
        }
      }
    });
  }

  it('two things of the same weight move at half speed', () => {
    const w = worldOf();
    const p = put(w, 'pouf', 3, 5);
    const d = decoy(w, 'pouf', 3.62, 5);
    run(w, 0.5, walk(p, 1, 0));
    const x = d.x;
    run(w, 1, walk(p, 1, 0));
    expect(d.x - x).toBeCloseTo(p.speed / 2, 1);
  });

  describe('something long, seen from above with its long side across the way', () => {
    const longAt = (w: World, x: number, y: number) => Object.assign(decoy(w, 'sofa', x, y, { turn: Math.PI / 2 }), { hy: 0.95 });
    /** Pushes upwards at `offset` metres from the middle and returns how far each end and the middle went. */
    const pushAt = (offset: number, seconds = 0.7) => {
      const w = worldOf();
      const long = longAt(w, 6, 5);
      const p = put(w, 'pouf', 6 + offset, 5 + long.hx + 0.31, { turn: -Math.PI / 2 });
      run(w, seconds, walk(p, 0, -1));
      // The long axis lies along (uy, -ux), which starts out pointing right.
      const end = (side: number) => ({ x: long.x + side * long.uy * long.hy, y: long.y - side * long.ux * long.hy });
      return { left: 5 - end(-1).y, middle: 5 - long.y, right: 5 - end(1).y, turned: Math.atan2(-long.ux, long.uy) };
    };

    it('goes along whole when pushed in the middle', () => {
      const { left, middle, right, turned } = pushAt(0);
      expect(middle).toBeGreaterThan(0.5);
      expect(left).toBeCloseTo(middle, 5);
      expect(right).toBeCloseTo(middle, 5);
      expect(turned).toBeCloseTo(0, 5);
    });

    it('swings around its right end when pushed on the left', () => {
      const { left, middle, right } = pushAt(-0.8, 0.4);
      expect(left).toBeGreaterThan(0.3);
      expect(middle).toBeLessThan(left * 0.7);
      expect(right).toBeLessThan(left * 0.25);
      expect(right).toBeGreaterThan(-0.05);
    });

    it('does the same, mirrored, when pushed on the right', () => {
      const l = pushAt(-0.8, 0.4);
      const r = pushAt(0.8, 0.4);
      expect(r.right).toBeCloseTo(l.left, 5);
      expect(r.left).toBeCloseTo(l.right, 5);
      expect(r.turned).toBeCloseTo(-l.turned, 5);
    });

    it('turns more the further from the middle it is pushed', () => {
      const turns = [0, 0.25, 0.5, 0.8].map((offset) => Math.abs(pushAt(offset, 0.4).turned));
      expect(turns).toEqual([...turns].sort((a, b) => a - b));
      expect(turns[3]!).toBeGreaterThan(0.15);
    });

    it('does not turn into a wall', () => {
      const w = worldOf();
      const long = longAt(w, 6, 0.58);
      const p = put(w, 'pouf', 5.2, 0.58 + long.hx + 0.31, { turn: -Math.PI / 2 });
      run(w, 2, walk(p, 0, -1));
      expect(long.y - long.hx * Math.abs(long.uy) - long.hy * Math.abs(long.ux)).toBeGreaterThan(0.09);
    });
  });

  it('a touch of a few centimetres slides past and leaves the other where it is', () => {
    const w = worldOf();
    const p = put(w, 'pouf', 4, 5.66);
    const d = decoy(w, 'fridge', 6, 5);
    run(w, 2.5, walk(p, 1, 0));
    expect(p.x).toBeGreaterThan(8);
    expect([d.x, d.y, d.ux]).toEqual([6, 5, 1]);
  });

  it('catching a corner turns the other out of the way', () => {
    const w = worldOf();
    const p = put(w, 'pouf', 4, 5.45);
    const d = decoy(w, 'fridge', 6, 5);
    run(w, 2.5, walk(p, 1, 0));
    expect(Math.abs(Math.atan2(d.uy, d.ux))).toBeGreaterThan(0.5);
    expect(p.x).toBeGreaterThan(d.x);
  });

  it('is stopped by a wall, together with the pusher', () => {
    const w = worldOf();
    const p = put(w, 'vacuum', 9.5, 5);
    const d = decoy(w, 'sofa', 11, 5);
    run(w, 3, walk(p, 1, 0));
    expect(d.x + d.hx).toBeLessThan(11.91);
    expect(p.x + p.hx).toBeLessThan(d.x - d.hx + 0.03);
  });

  it('works on a row of things', () => {
    const w = worldOf();
    const p = put(w, 'pouf', 3, 5);
    const row = [3.7, 4.4, 5.1].map((x) => decoy(w, 'pouf', x, 5));
    run(w, 3, walk(p, 1, 0));
    expect(row[2]!.x).toBeGreaterThan(5.6);
    for (const d of row) expect(d.y).toBeCloseTo(5, 5);
  });

  it('never shoves anything up a stair, but does over an edge', () => {
    const w = worldOf(house);
    const p = put(w, 'pouf', 2.9, 3.4, { turn: -Math.PI / 2 });
    const d = decoy(w, 'pouf', 2.9, 2.5);
    run(w, 4, walk(p, 0, -1));
    expect(d.z).toBe(0);
    const v = worldOf(house);
    const q = put(v, 'pouf', 10.5, 8.5, { z: 1.5, on: 'loft_1', turn: -Math.PI / 2 });
    const e = decoy(v, 'pouf', 10.5, 8.2 - 0.35, { z: 1.5, on: 'loft_1' });
    run(v, 0.8, walk(q, 0, -1));
    expect(e.z).toBeLessThan(1.5);
  });

  it('clears a doorway from either side', () => {
    for (const kind of kinds) {
      for (const [x, mx, turn] of [
        [3.6, 1, 0],
        [6.4, -1, Math.PI],
      ] as const) {
        const w = worldOf(house);
        const door = w.movers.find((m) => m.id === 'door_1')!;
        const panel = w.solids.find((s) => s.id === 'door_1')!;
        door.open = 1;
        panel.y += door.travelY;
        const p = put(w, 'vacuum', x, 2.7, { turn });
        const d = decoy(w, kind, 5, 2.7);
        run(w, 4, walk(p, mx, 0));
        expect(Math.abs(d.x - 5), `${kind} pushed ${mx > 0 ? 'east' : 'west'}`).toBeGreaterThan(1);
      }
    }
  });

  it('moves a hidden player exactly as it moves a decoy', () => {
    for (const kind of kinds) {
      const result = [false, true].map((player) => {
        const w = worldOf();
        const p = put(w, 'vacuum', 3, 5.1, { id: 90 });
        const d = put(w, kind, 5, 5, { player, id: 7 });
        run(w, 2, () => [[p, { mx: 1, my: 0.1 }], ...(player ? [[d, { mx: 0, my: 0, press: 'hide' as const }] as [typeof d, any]] : [])]);
        return [d.x, d.y, d.z, d.ux, d.uy, d.vx, d.vy];
      });
      expect(result[1], kind).toEqual(result[0]);
    }
  });
});
