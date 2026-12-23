import { describe, expect, it } from 'vitest';
import { createMatch, viewOf, type Intent, type Slot } from '../src/index.ts';
import { house, kinds, put, rules, run, worldOf } from './helpers.ts';

const slots: Slot[] = ['hide', 'use'];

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
        const intent: Intent = { mx: -1, my: 0, press: slots[i % slots.length] };
        run(w, 1 / 30, () => [[real, intent]]);
        out.push(JSON.stringify(viewOf(w, rules, viewer)));
      }
      expect(real.actor!.hidden).toBe(true);
      return out;
    });
    expect(views[1]).toEqual(views[0]);
  });

  it('are placed by the same draw: seats say nothing about order', () => {
    const positions = Array.from({ length: 200 }, (_, seed) => {
      const { world, seats } = createMatch(house, rules, ['pouf', 'pouf'], ['pouf'], seed);
      return world.bodies.findIndex((b) => b.id === seats[0]) / world.bodies.length;
    });
    const mean = positions.reduce((a, b) => a + b, 0) / positions.length;
    expect(mean).toBeGreaterThan(0.42);
    expect(mean).toBeLessThan(0.58);
  });

  it('every picked kind has a decoy twin', () => {
    for (let seed = 0; seed < 20; seed++) {
      const { world } = createMatch(house, rules, ['sofa', 'fridge'], ['pouf'], seed);
      for (const kind of ['sofa', 'fridge']) expect(world.bodies.filter((b) => b.kind === kind && !b.actor).length, `${kind} ${seed}`).toBeGreaterThan(0);
    }
  });
});
