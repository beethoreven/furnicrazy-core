import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { classic, dialsOf, makeRules, modeById, onlyChanges, PUBLISHED, readPublished, readTuning, tuningOwners } from '../content/index.ts';
import { CORE_VERSION } from '../protocol/index.ts';
import { createMatch, viewOf } from '../src/index.ts';
import { decoy, endlessRules, house, kinds, put, run, worldOf } from './helpers.ts';

const file = (numbers: unknown) => JSON.stringify({ format: 'tuning', formatVersion: 1, name: 'test', numbers });

describe('dials', () => {
  it('exist for everybody, each with a name of its own and a usual value within its bounds', () => {
    for (const owner of tuningOwners()) {
      const dials = dialsOf(owner);
      expect(dials.length, owner).toBeGreaterThan(0);
      expect(new Set(dials.map((d) => d.key)).size, owner).toBe(dials.length);
      for (const d of dials) {
        expect(d.value, `${owner}.${d.key}`).toBeGreaterThanOrEqual(d.least);
        expect(d.value, `${owner}.${d.key}`).toBeLessThanOrEqual(d.most);
      }
    }
  });

  it('can be turned from end to end: the value arrives, nothing else moves, and the rules stay sound', () => {
    for (const owner of tuningOwners()) {
      const usual = dialsOf(owner);
      for (const { key, least, most } of usual) {
        for (const value of [least, most]) {
          const numbers = { [owner]: { [key]: value } };
          const now = dialsOf(owner, numbers);
          expect(now.find((d) => d.key === key)!.value, `${owner}.${key}`).toBeCloseTo(value, 1);
          const moved = now.filter((d, i) => d.key !== key && Math.abs(d.value - usual[i]!.value) > 1e-3).map((d) => d.key);
          expect(now.length, `${owner}.${key}`).toBe(usual.length);
          expect(moved, `${owner}.${key}`).toEqual([]);
          expect(() => makeRules(modeById('babies'), numbers)).not.toThrow();
        }
      }
    }
  });

  it('follow the shared number until they have one of their own', () => {
    const { kinds } = makeRules(classic, { shared: { speed: 3 }, sofa: { speed: 2 } });
    expect([kinds.vacuum!.speed, kinds.sofa!.speed]).toEqual([3, 2]);
    expect(dialsOf('vacuum').find((d) => d.key === 'speed')!.follows).toBe(true);
    expect(dialsOf('sofa', { sofa: { speed: 2 } }).find((d) => d.key === 'speed')!.follows).toBe(false);
  });

  it('keep the distance of a dash when only its time changes', () => {
    const before = makeRules(classic, {}).actions['sofa.attack']!.phases[1]!;
    const after = makeRules(classic, { sofa: { 'attack.active.seconds': 0.7 } }).actions['sofa.attack']!.phases[1]!;
    expect(after.dash! * after.seconds).toBeCloseTo(before.dash! * before.seconds);
  });
});

describe('a tuning file', () => {
  it('is refused with a reason if a number is unknown or out of bounds', () => {
    expect(readTuning(file({ vacuum: { speed: 2 } })).issues).toEqual([]);
    expect(readTuning(file({ vacuum: { speed: 99 }, sofa: { wings: 2 }, ghost: { hp: 1 } })).issues).toEqual([
      'vacuum.speed: must be from 0.5 to 6',
      'sofa.wings: unknown number',
      'ghost.hp: unknown number',
    ]);
    expect(readTuning(file({ sofa: { 'attack.active.dash': 6, 'attack.active.seconds': 0.1 } })).issues).toHaveLength(1);
    expect(readTuning('{').issues).toEqual(['the file is not valid JSON']);
    expect(readTuning('{"numbers":{}}').issues.length).toBeGreaterThan(0);
  });

  it('that is newer than the program is used as far as the program knows and allows it', () => {
    const newer = JSON.stringify({ ...JSON.parse(file({ vacuum: { speed: 2, wings: 3, hp: 9999 }, lamp: { hp: 50 } })), note: 'from the future' });
    expect(readPublished(newer)).toEqual({
      numbers: { vacuum: { speed: 2 } },
      skipped: ['vacuum.wings: unknown number', 'vacuum.hp: must be from 20 to 400', 'lamp.hp: unknown number'],
    });
    expect(readPublished('<html>')).toBeNull();
    expect(readPublished('{"format":"scene"}')).toBeNull();
  });

  it('keeps only what changes something', () => {
    expect(onlyChanges({ shared: { speed: 3 }, vacuum: { speed: 3, hp: 90 }, sofa: { hp: 100 } })).toEqual({ shared: { speed: 3 }, vacuum: { hp: 90 } });
  });

  it('that comes with this version is sound', () => {
    expect(readTuning(readFileSync(new URL('../content/tuning.json', import.meta.url), 'utf8')).issues).toEqual([]);
    expect(onlyChanges(PUBLISHED)).toEqual(PUBLISHED);
  });
});

describe('in a match', () => {
  it('everybody sees as far as their own furniture does', () => {
    const mode = endlessRules(classic).mode;
    const short = makeRules(mode, { pouf: { sight: 3 } });
    const w = worldOf();
    const far = put(w, 'vacuum', 7.5, 7);
    const near = put(w, 'pouf', 11.5, 7);
    expect(viewOf(w, short, far).bodies.map((b) => b.key)).toEqual([near.id]);
    expect(viewOf(w, short, near).bodies).toEqual([]);
  });

  it('nothing breaks however far the numbers are turned within their bounds', () => {
    const farthest = (end: 'least' | 'most') =>
      Object.fromEntries(tuningOwners().map((owner) => [owner, Object.fromEntries(dialsOf(owner).map((d) => [d.key, d[end]]))]));
    for (const numbers of [farthest('least'), farthest('most')]) {
      const { mode } = endlessRules(modeById('babies'));
      const extreme = makeRules(mode, numbers);
      const { world } = createMatch(house, extreme, kinds, kinds, 3);
      for (const b of world.bodies) if (b.actor) b.actor.hp = 1e9;
      const [width, depth] = house.size;
      run(
        world,
        8,
        (t, tick) =>
          world.bodies
            .filter((b) => b.actor)
            .map((b, i) => [b, { mx: Math.cos(t + i), my: Math.sin(t + i), ...(tick % 20 === i && { press: tick % 40 === i ? 'attack' : 'skill' }) }]),
        extreme,
      );
      for (const b of world.bodies) {
        expect([b.x, b.y, b.z, b.vx, b.vy].every(Number.isFinite)).toBe(true);
        expect(b.x > -1 && b.x < width + 1 && b.y > -1 && b.y < depth + 1, `${b.kind} left the house`).toBe(true);
      }
    }
  });

  it('ends when the time is up, with everybody left as winners', () => {
    const timed = makeRules({ ...classic, seconds: 2 }, {});
    const w = worldOf();
    const [a, b] = [put(w, 'pouf', 7, 7), put(w, 'sofa', 9, 7)];
    decoy(w, 'pouf', 10.5, 6);
    run(w, 1.9, undefined, timed);
    expect(w.winners).toBeNull();
    run(w, 0.2, undefined, timed);
    expect(w.winners).toEqual([a.id, b.id]);
  });
});

it('the version told to clients is the version of the package', () => {
  expect(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version).toBe(CORE_VERSION);
});
