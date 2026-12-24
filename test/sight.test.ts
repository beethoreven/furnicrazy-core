import { describe, expect, it } from 'vitest';
import { hiddenBelow, viewOf, type Body, type World } from '../src/index.ts';
import { decoy, hold, house, put, rules, run, worldOf } from './helpers.ts';

const sees = (w: World, viewer: Body, target: Body) => viewOf(w, rules, viewer).bodies.some((b) => b.key === target.id);

describe('sight', () => {
  it('follows height: what is lower than the eye hides only low things close behind it', () => {
    const sofa = { key: 's', x: 1, y: 0, ux: 1, uy: 0, hx: 0.5, hy: 1, r: 0, top: 0.85 };
    const eye = { x: 0, y: 0, z: 1.2 };
    expect(hiddenBelow(eye, 2, 0, sofa)).toBeCloseTo(1.2 - 0.35 / 0.75);
    expect(hiddenBelow(eye, 6, 0, sofa)).toBeLessThan(0);
    expect(hiddenBelow(eye, 2, 5, sofa)).toBe(-Infinity);
    expect(hiddenBelow(eye, 2, 0, { ...sofa, top: 1.8 })).toBeGreaterThan(1.8);
  });

  it('a fridge hides a pouf; a pouf hides nothing tall', () => {
    const w = worldOf();
    const me = put(w, 'vacuum', 3, 5);
    decoy(w, 'fridge', 4.5, 5);
    const behindFridge = decoy(w, 'pouf', 5.6, 5);
    decoy(w, 'pouf', 3, 6);
    const behindPouf = decoy(w, 'fridge', 3, 7.5);
    expect(sees(w, me, behindFridge)).toBe(false);
    expect(sees(w, me, behindPouf)).toBe(true);
  });

  it('ends at the sight radius', () => {
    const w = worldOf();
    const me = put(w, 'vacuum', 1, 5);
    expect(sees(w, me, decoy(w, 'fridge', 6.5, 5))).toBe(true);
    expect(sees(w, me, decoy(w, 'fridge', 8, 5))).toBe(false);
  });

  it('a view contains no trace of what is out of sight', () => {
    const w = worldOf(house);
    const me = put(w, 'vacuum', 2.5, 3, { on: 'kitchen' });
    const other = put(w, 'sofa', 8, 1.2, { on: 'tatami' });
    const before = JSON.stringify(viewOf(w, rules, me));
    other.actor!.hidden = false;
    other.x += 1;
    w.movers[1]!.open = 0.5;
    expect(JSON.stringify(viewOf(w, rules, me))).toBe(before);
  });
});

describe('a sliding door', () => {
  const setUp = () => {
    const w = worldOf(house);
    const puller = put(w, 'vacuum', 4.4, 2.7, { on: 'kitchen' });
    const friend = put(w, 'pouf', 3.6, 1.9, { on: 'kitchen' });
    const beyond = decoy(w, 'fridge', 6.8, 2.6, { on: 'tatami' });
    return { w, puller, friend, beyond, door: w.movers.find((m) => m.id === 'door_1')! };
  };

  it('shows nothing while shut, and nothing to whoever pulls it until they let go', () => {
    const { w, puller, friend, beyond, door } = setUp();
    expect([sees(w, puller, beyond), sees(w, friend, beyond)]).toEqual([false, false]);
    run(w, 1.6, hold(puller));
    expect(door.open).toBeCloseTo(0.8, 1);
    expect([sees(w, puller, beyond), sees(w, friend, beyond)]).toEqual([false, true]);
    run(w, 0.1);
    expect(sees(w, puller, beyond)).toBe(true);
  });

  it('takes two seconds from shut to open, slides only while the key is down, and stays wherever it is let go', () => {
    const { w, puller, door } = setUp();
    run(w, 0.5, hold(puller));
    expect(door.open).toBeCloseTo(0.25, 2);
    run(w, 2);
    expect(door.open).toBeCloseTo(0.25, 2);
    run(w, 0.5, hold(puller));
    expect(door.open).toBeCloseTo(0.5, 2);
    run(w, 1, hold(puller));
    expect(door.open).toBe(1);
    // Holding on does not send it back; pressing anew does.
    run(w, 1, hold(puller));
    expect(door.open).toBe(1);
    run(w, 0.1);
    run(w, 1, hold(puller));
    expect(door.open).toBeCloseTo(0.5, 2);
  });

  it('goes the way the direction keys say, from anywhere', () => {
    const { w, puller, door } = setUp();
    const way = Math.sign(door.travelY);
    run(w, 1, hold(puller));
    const [x, y] = [puller.x, puller.y];
    run(w, 0.5, hold(puller, 0, -way));
    expect(door.open).toBeCloseTo(0.25, 1);
    run(w, 0.5, hold(puller, 0, way));
    expect(door.open).toBeCloseTo(0.5, 1);
    expect([puller.x, puller.y]).toEqual([x, y]);
  });

  it('is held by anything standing in it', () => {
    const { w, puller, door } = setUp();
    run(w, 2.1, hold(puller));
    decoy(w, 'fridge', 5, 2.4, { on: 'kitchen' });
    run(w, 0.5);
    run(w, 5, hold(puller));
    expect(door.open).toBeGreaterThan(0.2);
    expect(door.open).toBeLessThan(1);
    expect(puller.actor!.action?.id).toBe('door.slide');
  });
});
