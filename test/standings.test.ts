import { describe, expect, it } from 'vitest';
import { classic, makeRules, modeById, modeFor, usualSettings } from '../content/index.ts';
import { standings, step, type World } from '../src/index.ts';
import { decoy, put, rules, run, worldOf } from './helpers.ts';

const strike = (w: World, by: number, ...to: number[]) => to.forEach((id) => w.damage.push({ to: id, by, amount: 1, cause: 'test' }));
const next = (w: World) => step(w, rules, new Map());
/** Points and places by body id. */
const result = (w: World) => Object.fromEntries(standings(w, rules).map((s) => [s.body, [s.points, s.place]]));

describe('points', () => {
  const four = () => {
    const w = worldOf();
    const ids = [1, 2, 3, 4].map((id) => put(w, 'pouf', id * 2, 5, { id }).id);
    decoy(w, 'pouf', 10, 8, { id: 9 });
    return { w, ids };
  };

  it('are one for every opponent broken and two for being whole at the end', () => {
    const { w } = four();
    strike(w, 1, 2);
    next(w);
    strike(w, 1, 3);
    next(w);
    expect(result(w)).toEqual({ 1: [4, 1], 4: [2, 2], 2: [0, 3], 3: [0, 3] });
  });

  it('put a dead hero above somebody who only hid', () => {
    const { w } = four();
    strike(w, 1, 2, 3);
    next(w);
    // Three opponents broken in all, and broken itself in the same tick as the last one.
    strike(w, 1, 4);
    strike(w, 4, 1);
    next(w);
    expect(result(w)).toEqual({ 1: [3, 1], 4: [1, 2], 2: [0, 3], 3: [0, 3] });
    expect(w.over).toBe(true);
  });

  it('give the same place for the same number, and leave out the places after it', () => {
    const { w } = four();
    strike(w, 1, 2);
    strike(w, 3, 4);
    next(w);
    expect(result(w)).toEqual({ 1: [3, 1], 3: [3, 1], 2: [0, 3], 4: [0, 3] });
  });

  it('go to everybody who strikes in the tick in which something breaks', () => {
    const { w } = four();
    strike(w, 1, 4);
    strike(w, 2, 4);
    next(w);
    expect(w.broke).toEqual({ 1: 1, 2: 1 });
    expect(w.events.filter((e) => e.type === 'eliminated')).toMatchObject([{ body: 4, by: [1, 2] }]);
  });

  it('go to nobody when somebody leaves, or for a decoy', () => {
    const { w } = four();
    strike(w, 0, 2);
    strike(w, 1, 9);
    next(w);
    expect(w.broke).toEqual({});
    expect(w.bodies.some((b) => b.id === 2)).toBe(false);
  });
});

describe('a match', () => {
  it('lasts sixty seconds unless the host wants something else', () => {
    expect(modeFor(usualSettings()).seconds).toBe(60);
    expect(modeFor({ ...usualSettings(), babies: 'on', pets: 'on' }).seconds).toBe(60);
    expect(modeFor({ ...usualSettings(), seconds: '180' }).seconds).toBe(180);
    expect(modeFor({ ...usualSettings(), seconds: '0' }).seconds).toBeNull();
  });

  it('ends when its time is up, and everybody who is left has survived', () => {
    for (const mode of [classic, modeById('babies')]) {
      const timed = makeRules({ ...mode, seconds: 2 }, {});
      const w = worldOf();
      for (const [i, kind] of ['pouf', 'sofa', 'fridge'].entries()) put(w, kind, 3 + 3 * i, 7, { id: i + 1 });
      run(w, 1.9, undefined, timed);
      expect(w.over).toBe(false);
      run(w, 0.2, undefined, timed);
      expect(w.over).toBe(true);
      expect(standings(w, timed).map((s) => [s.points, s.place])).toEqual([[2, 1], [2, 1], [2, 1]]); // prettier-ignore
      const { tick } = w;
      run(w, 1, undefined, timed);
      expect([w.tick, w.events]).toEqual([tick, []]);
    }
  });
});
