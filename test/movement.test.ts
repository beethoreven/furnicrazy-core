import { describe, expect, it } from 'vitest';
import { houseById } from '../content/index.ts';
import { house, kinds, press, put, room, run, scene, walk, worldOf } from './helpers.ts';

const at = (b: { x: number; y: number; z: number }) => [b.x, b.y, b.z].map((v) => Math.round(v * 100) / 100);

describe('walking', () => {
  it('climbs a stair because every step is low enough', () => {
    for (const kind of kinds) {
      const w = worldOf(house);
      const b = put(w, kind, 2.9, 2.9, { on: 'kitchen', turn: -Math.PI / 2 });
      run(w, 2, walk(b, 0, -1));
      expect(b.support, kind).toBe('counter_1');
      expect(b.z).toBeCloseTo(0.9);
    }
  });

  it('cannot get onto a counter or the high part of a stair from the side', () => {
    const w = worldOf(house);
    const counter = put(w, 'vacuum', 1.5, 2);
    const stair = put(w, 'vacuum', 9.6, 7);
    run(w, 2, () => [
      [counter, { mx: 0, my: -1 }],
      [stair, { mx: 0, my: 1 }],
    ]);
    expect(counter.z).toBe(0);
    expect(stair.z).toBe(0);
  });

  it('comes back down a stair without falling', () => {
    const w = worldOf(house);
    const b = put(w, 'fridge', 10.6, 8.4, { z: 1.5, on: 'loft_1', turn: Math.PI });
    const events = run(w, 3, walk(b, -1, 0));
    expect(b.z).toBe(0);
    expect(events.filter((e) => e.type === 'landed')).toEqual([]);
  });

  it('slides along a wall and never leaves the room', () => {
    for (const kind of kinds) {
      const w = worldOf();
      const b = put(w, kind, 6, 8);
      run(w, 5, walk(b, 1, 1));
      expect(b.x, kind).toBeGreaterThan(10);
      expect(b.x).toBeLessThan(11.9);
      expect(b.y).toBeLessThan(9.9);
    }
  });

  describe('against the edge of an opening', () => {
    const wall = { id: 'inner', storey: 'ground', path: [[600, 0], [600, 1000]] as [number, number][], thickness: 10, height: 240, look: 'plaster', openings: [{ id: 'way', segment: 0, from: 380, to: 620 }] }; // prettier-ignore
    const zones = [{ id: 'west', surface: 'floor', area: [20, 20, 560, 960] as [number, number, number, number], max: 9 }];
    /** Walks east for two seconds towards an opening whose frame catches the body by so many metres. */
    const caughtBy = (kind: string, metres: number, hidden = false) => {
      const w = worldOf(room({ walls: [wall], zones }));
      const b = put(w, kind, 4, 5, { hidden });
      // It turns to where it walks, so its width lies across the way.
      b.y = 3.8 + b.hy - metres;
      if (hidden) b.x = 6 - 0.05 - b.hx;
      run(w, 2, walk(b, 1, 0));
      return b;
    };
    it('is led through if it catches by little', () => {
      for (const kind of kinds) expect(caughtBy(kind, 0.3).x, kind).toBeGreaterThan(7);
    });
    it('stops, and stays where it is, if it catches by more', () => {
      for (const kind of kinds) {
        const b = caughtBy(kind, 0.45);
        expect(b.x, kind).toBeLessThan(6);
        expect(b.y, kind).toBeCloseTo(3.8 + b.hy - 0.45, 5);
      }
    });
    it('stays hidden, and in its place, if it is', () => {
      const b = caughtBy('fridge', 0.3, true);
      expect(b.actor!.hidden).toBe(true);
      expect(b.y).toBeCloseTo(3.8 + b.hy - 0.3, 5);
    });
  });

  it('gets up a stair that it takes too close to the wall of the storey above', () => {
    const w = worldOf(scene(houseById('court_house')));
    const b = put(w, 'sofa', 6.95, 15.3, { on: 'stair_hall', turn: -Math.PI / 2 });
    run(w, 4, walk(b, 0, -1));
    expect(b.z).toBeCloseTo(2.6, 5);
  });

  it('does not pass through a wall however hard it is hit', () => {
    const w = worldOf();
    const b = put(w, 'pouf', 6, 5);
    b.vx = 1e4;
    run(w, 3);
    expect(b.x).toBeLessThan(11.9);
  });
});

describe('heights', () => {
  it('walks off a counter unharmed', () => {
    const w = worldOf(house);
    const b = put(w, 'vacuum', 1.5, 0.38, { z: 0.9, on: 'counter_1' });
    const events = run(w, 1.5, walk(b, 0, 1));
    expect(b.z).toBe(0);
    expect(events.some((e) => e.type === 'landed')).toBe(true);
    expect(b.actor!.action).toBeNull();
  });

  it('is dizzy for two seconds after a fall from too high', () => {
    const w = worldOf(house);
    const b = put(w, 'vacuum', 10.5, 8.3, { z: 1.5, on: 'loft_1' });
    run(w, 1.2, walk(b, 0, -1));
    expect(b.z).toBe(0);
    expect(b.actor!.action?.id).toBe('vacuum.dizzy');
    expect(b.actor!.hidden).toBe(false);
    const { x, y } = b;
    run(w, 0.8, () => [[b, { mx: 1, my: 0, press: 'attack' }]]);
    expect([b.x, b.y]).toEqual([x, y]);
    run(w, 1.6);
    expect(b.actor!.action).toBeNull();
    run(w, 0.5, walk(b, -1, 0));
    expect(b.x).toBeLessThan(x);
  });

  it('makes whoever it comes down on dizzy too, hidden or not, but nobody beside', () => {
    const w = worldOf(house);
    const b = put(w, 'vacuum', 10.5, 8.3, { z: 1.5, on: 'loft_1' });
    const hit = put(w, 'sofa', 10.5, 7.2);
    const beside = put(w, 'pouf', 8.6, 7.2);
    for (let i = 0; i < 45 && !w.events.some((e) => e.type === 'landed'); i++) run(w, 1 / 30, walk(b, 0, -1));
    expect([b, hit, beside].map((x) => x.actor!.action?.id)).toEqual(['vacuum.dizzy', 'sofa.dizzy', undefined]);
    expect(hit.actor!.hidden).toBe(false);
  });

  it('a hop is only for show; the spring reaches a counter', () => {
    const w = worldOf(house);
    const hopper = put(w, 'pouf', 1.5, 1.2);
    run(w, 3, () => [[hopper, { mx: 0, my: -1, press: 'jump' }]]);
    expect(at(hopper)[2]).toBe(0);
    const v = worldOf(house);
    const springer = put(v, 'pouf', 1.5, 1.2);
    run(v, 0.1, press(springer, 'skill'));
    run(v, 2, walk(springer, 0, -1));
    expect(springer.support).toBe('counter_1');
    expect(springer.stepUp).toBe(0.25);
  });
});
