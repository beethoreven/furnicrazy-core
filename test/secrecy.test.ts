import { describe, expect, it } from 'vitest';
import { classic } from '../content/index.ts';
import { createMatch, facingToStep, makeActor, makeBody, panelOf, viewOf, type Body, type Intent, type Slot } from '../src/index.ts';
import { endlessRules, house, kinds, longHouse, put, rules, run, worldOf } from './helpers.ts';

const slots: (Slot | undefined)[] = ['hide', undefined];

describe('a hidden player and a decoy', () => {
  it('fill in the same fields', () => {
    const { world, seats } = createMatch(house, rules, ['vacuum', 'sofa', 'fridge', 'pouf'], kinds, 5);
    const fields = new Set<string>();
    for (const id of seats) {
      const viewer = world.bodies.find((b) => b.id === id)!;
      for (const body of viewOf(world, rules, viewer).bodies) fields.add(Object.keys(body).sort().join());
    }
    expect([...fields]).toEqual(['facing,key,kind,x,y,z']);
  });

  it('look the same when they change places, whatever the hidden player presses in vain', () => {
    const views = [false, true].map((swapped) => {
      const w = worldOf();
      const viewer = put(w, 'vacuum', 6, 7, { id: 1 });
      // Both stand flush against a wall, so holding a key towards it achieves nothing.
      const real = put(w, 'fridge', 0.49, swapped ? 6 : 8, { id: swapped ? 2 : 3 });
      put(w, 'fridge', 0.49, swapped ? 8 : 6, { id: swapped ? 3 : 2, player: false });
      const out: string[] = [];
      for (let i = 0; i < 60; i++) {
        const intent: Intent = { mx: -1, my: 0, press: slots[i % slots.length], use: i % 5 < 3 };
        run(w, 1 / 30, () => [[real, intent]]);
        out.push(JSON.stringify(viewOf(w, rules, viewer)));
      }
      expect(real.actor!.hidden).toBe(true);
      return out;
    });
    expect(views[1]).toEqual(views[0]);
  });

  it('move alike when pushed, also with tuned numbers and after the player has fought and hidden again', () => {
    const tuned = endlessRules(classic, { shared: { mass: 70, hideSeconds: 1, speed: 4 }, sofa: { hp: 300, stepUp: 0.4, mass: 90, turn: 900 } });
    const paths = [true, false].map((isPlayer) => {
      const w = worldOf();
      const [sofa, fridge] = ['sofa', 'fridge'].map((id) => tuned.kinds[id]!);
      const me = makeBody(sofa!, 1, 6, 5, 0, 'floor', [1, 0], isPlayer ? makeActor(sofa!) : null);
      w.bodies = [me];
      const act = (seconds: number, intent: Intent) => run(w, seconds, (_, tick) => [[me, tick === 0 ? intent : { ...intent, press: undefined }]], tuned);
      if (isPlayer) {
        act(1, { mx: 1, my: 0.3 });
        act(2, { mx: 0, my: 0, press: 'attack' });
        act(2, { mx: 0, my: 0, press: 'jump' });
        act(2, { mx: 0, my: 0, press: 'hide' });
        expect(me.actor!.hidden).toBe(true);
      }
      Object.assign(me, { x: 6, y: 5, ux: 1, uy: 0 });
      const pusher: Body = makeBody(fridge!, 2, 3.5, 5.3, 0, 'floor', [1, 0], makeActor(fridge!));
      w.bodies.push(pusher);
      const path: number[][] = [];
      for (let i = 0; i < 60; i++) {
        run(w, 1 / 30, () => [[pusher, { mx: 1, my: 0 }]], tuned);
        path.push([me.x, me.y, me.z, me.ux, me.uy]);
      }
      return path;
    });
    expect(paths[0]!.at(-1)![0]).toBeGreaterThan(6.5);
    expect(paths[0]).toEqual(paths[1]);
  });

  it('are placed by the same draw: seats say nothing about order', () => {
    const positions = Array.from({ length: 200 }, (_, seed) => {
      const { world, seats } = createMatch(house, rules, ['pouf', 'pouf'], ['pouf'], seed);
      return (world.bodies.findIndex((b) => b.id === seats[0]) + 0.5) / world.bodies.length;
    });
    const mean = positions.reduce((a, b) => a + b, 0) / positions.length;
    expect(mean).toBeGreaterThan(0.42);
    expect(mean).toBeLessThan(0.58);
  });

  it('stand alike once hidden, whichever keys have led there: facing anywhere, at whole centimetres', () => {
    const facings: number[] = [];
    let atWall = 0;
    for (let n = 0; n < 160; n++) {
      const w = worldOf();
      w.random.play = [n, n * 7 + 1, 3, 4];
      const [mx, my] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]][n % 8]!; // prettier-ignore
      // Half of them walk until a wall stops them.
      const me = put(w, kinds[n % kinds.length]!, 6, 5);
      run(w, n % 16 < 8 ? 1 : 5, () => [[me, { mx: mx!, my: my! }]]);
      const from = [me.x, me.y] as const;
      run(w, 2, (_, tick) => [[me, tick === 0 ? { mx: 0, my: 0, press: 'hide' } : { mx: 0, my: 0 }]]);
      expect(me.actor!.hidden).toBe(true);
      expect(Math.hypot(me.x - from[0], me.y - from[1])).toBeLessThan(0.31);
      expect([me.x, me.y].map((v) => Math.round(v * 1e6) % 1e4)).toEqual([0, 0]);
      facings.push(facingToStep(me.ux, me.uy));
      if (n % 16 >= 8) atWall++;
    }
    expect(atWall).toBe(80);
    // By chance alone it would be one in 32.
    expect(facings.filter((f) => f % 32 === 0).length).toBeLessThan(16);
    for (let quarter = 0; quarter < 4; quarter++) expect(facings.filter((f) => f >> 6 === quarter).length).toBeGreaterThan(20);
  });

  it('leave a door as it is told to others until it really moves', () => {
    for (const [open, opening, mx] of [
      [0, true, -1],
      [1, false, 1],
      [0, true, 0],
      [1, false, 0],
    ] as const) {
      const w = worldOf(longHouse);
      const mover = w.movers[0]!;
      Object.assign(mover, { open, opening });
      Object.assign(panelOf(w, mover), { x: mover.homeX + mover.travelX * open, y: mover.homeY + mover.travelY * open });
      const long = Math.hypot(mover.travelX, mover.travelY);
      const me = put(w, 'fridge', mover.homeX - mover.travelY / long, mover.homeY + mover.travelX / long);
      const way = [(mx * mover.travelX) / long, (mx * mover.travelY) / long] as const;
      const { x, y } = me;
      run(w, 0.2, () => {
        Object.assign(me, { x, y });
        return [[me, { mx: way[0], my: way[1], use: true }]];
      });
      // Towards the end that it is at, nothing gives way.
      if (mx !== 0) expect(mover.open).toBe(open);
      expect(mover.opening === opening || mover.open !== open).toBe(true);
    }
  });

  it('every picked kind has a decoy twin', () => {
    for (let seed = 0; seed < 20; seed++) {
      const { world } = createMatch(house, rules, ['sofa', 'fridge'], ['pouf'], seed);
      for (const kind of ['sofa', 'fridge']) expect(world.bodies.filter((b) => b.kind === kind && !b.actor).length, `${kind} ${seed}`).toBeGreaterThan(0);
    }
  });
});
