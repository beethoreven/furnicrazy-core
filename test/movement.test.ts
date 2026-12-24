import { describe, expect, it } from 'vitest';
import { house, kinds, press, put, run, walk, worldOf } from './helpers.ts';

const at = (b: { x: number; y: number; z: number }) => [b.x, b.y, b.z].map((v) => Math.round(v * 100) / 100);

describe('walking', () => {
  it('climbs a stair because every step is low enough', () => {
    for (const kind of ['vacuum', 'pouf', 'fridge']) {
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
