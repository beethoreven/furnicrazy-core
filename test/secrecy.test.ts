import { describe, expect, it } from 'vitest';
import { classic } from '../content/index.ts';
import { createMatch, makeActor, makeBody, viewOf, type Body, type Intent, type Slot } from '../src/index.ts';
import { endlessRules, house, kinds, put, rules, run, worldOf } from './helpers.ts';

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

  it('every picked kind has a decoy twin', () => {
    for (let seed = 0; seed < 20; seed++) {
      const { world } = createMatch(house, rules, ['sofa', 'fridge'], ['pouf'], seed);
      for (const kind of ['sofa', 'fridge']) expect(world.bodies.filter((b) => b.kind === kind && !b.actor).length, `${kind} ${seed}`).toBeGreaterThan(0);
    }
  });
});
