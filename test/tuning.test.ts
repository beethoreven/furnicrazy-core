import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  allFurniture,
  classic,
  COMMON,
  demoHouse,
  dialsOf,
  fingerprint,
  known,
  makeRules,
  modeById,
  type Numbers,
  onlyChanges,
  readPublished,
  readTuning,
  readyFurniture,
  SHARED,
  ADULT,
  BABY,
  DOG,
  tuningOwners,
  withNames,
} from '../content/index.ts';
import { CORE_VERSION } from '../protocol/index.ts';
import { createMatch, viewOf } from '../src/index.ts';
import { decoy, endlessRules, house, kinds, press, put, run, scene, worldOf } from './helpers.ts';

const emptyHouse = {
  ...demoHouse,
  walls: [],
  objects: [],
  stairs: [],
  entrances: [],
  zones: [{ id: 'zone', surface: 'floor', area: [10, 10, 100, 100] as [number, number, number, number], max: 1 }],
};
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
          expect(() => makeRules(modeById('classic+babies+pets'), numbers)).not.toThrow();
        }
      }
    }
  });

  it('are named in words of their own, for every furniture there is', () => {
    for (const owner of tuningOwners()) {
      const names = dialsOf(owner).map((d) => [d.group, d.part, d.name].join('/'));
      expect(new Set(names).size, `${owner}: two numbers have the same name`).toBe(names.length);
      for (const { key, group, part, name, unit } of dialsOf(owner)) {
        // A new phase or hit needs a word in PHASES or HITS.
        expect(/[a-z]/i.test(`${group}${part ?? ''}${name}${unit}`), `${owner}.${key} is called "${part ?? ''} ${name}"`).toBe(false);
      }
    }
  });

  it('list the same abilities in the same order for all furniture, and every one follows the shared number at first', () => {
    const abilities = (owner: string) => dialsOf(owner).filter((d) => d.group === COMMON);
    const listed = (owner: string) => abilities(owner).map((d) => ({ ...d, follows: true }));
    const shared = listed(SHARED).filter((d) => d.key !== 'framed' && !d.key.startsWith('repair.'));
    expect(shared.map((d) => d.name)).toEqual(expect.arrayContaining(['走路速度', '轉身速度', '跳躍高度', '跳得上多高', '躲回去要多久', '視野範圍']));
    for (const { id } of allFurniture) {
      expect(listed(id), id).toEqual(shared);
      expect(
        abilities(id).every((d) => d.follows),
        id,
      ).toBe(true);
    }
  });

  it('let every piece jump as high, as long and onto as much as it is told', () => {
    const { kinds, actions } = makeRules(classic, { shared: { 'jump.height': 0.3 }, washer: { 'jump.height': 0.5, 'jump.climb': 0.9, 'jump.seconds': 0.6 } });
    expect([kinds.sofa!.hop, kinds.washer!.hop]).toEqual([0.3, 0.5]);
    expect(actions['washer.jump']!.phases[0]).toMatchObject({ seconds: 0.6, enter: [{ with: { to: 0.9 } }] });
    expect(actions['sofa.jump']!.phases[0]!.enter).toBeUndefined();
  });

  it('follow the shared number until they have one of their own', () => {
    const { kinds } = makeRules(classic, { shared: { speed: 3 }, sofa: { speed: 2 } });
    expect([kinds.vacuum!.speed, kinds.sofa!.speed]).toEqual([3, 2]);
    expect(dialsOf('vacuum').find((d) => d.key === 'speed')!.follows).toBe(true);
    expect(dialsOf('sofa', { sofa: { speed: 2 } }).find((d) => d.key === 'speed')!.follows).toBe(false);
  });

  it('give every piece its own time to hide, to be dizzy, and to slide a door, and its own turning', () => {
    const own = { hideSeconds: 3, dizzySeconds: 5, doorSeconds: 4, turn: 360 };
    const { kinds: all, actions } = makeRules(classic, { sofa: own });
    const of = (id: string) => [actions[`${id}.hide`]!.phases[0]!.seconds, actions[`${id}.dizzy`]!.phases[0]!.seconds, all[id]!.doorSeconds];
    expect([of('sofa'), of('pouf')]).toEqual([[3, 5, 4], [1.5, 2, 2]]); // prettier-ignore
    expect(all.sofa!.turn).toBeCloseTo(2 * Math.PI);
    for (const key of Object.keys(own))
      expect(
        dialsOf('sofa').find((d) => d.key === key),
        key,
      ).toMatchObject({ follows: true });
  });

  it('keep the distance of a dash when only its time changes', () => {
    const dash = (numbers: Numbers) => dialsOf('sofa', numbers).find((d) => d.key === 'attack.active.dash')!.value;
    expect(dash({ sofa: { 'attack.active.seconds': 0.7 } })).toBeCloseTo(dash({}), 2);
  });
});

describe('the numbers mean what they say', () => {
  const longRoom = () =>
    worldOf(scene({ ...emptyHouse, size: [3000, 1000], surfaces: [{ id: 'floor', storey: 'ground', area: [0, 0, 3000, 1000], look: 'plank' }] }));
  const alone = (numbers: Numbers) => endlessRules(classic, numbers);
  it('a dash goes as far', () => {
    for (const [metres, seconds] of [
      [2.2, 0.35],
      [1, 0.12],
      [3, 0.5],
    ] as const) {
      const w = longRoom();
      const me = put(w, 'sofa', 5, 5, { hidden: false });
      run(w, 3, press(me, 'attack'), alone({ sofa: { 'attack.active.dash': metres, 'attack.active.seconds': seconds } }));
      expect(me.x - 5).toBeCloseTo(metres, 1);
    }
  });
  it('a shove sends ordinary furniture as far', () => {
    for (const metres of [0.4, 1, 1.6]) {
      const w = longRoom();
      const me = put(w, 'fridge', 5, 5, { hidden: false });
      const other = decoy(w, 'pouf', 6, 5);
      const from = other.x;
      run(w, 4, press(me, 'attack'), alone({ fridge: { 'attack.hit.knock': metres } }));
      expect(Math.abs(other.x - from - metres), `${metres} m`).toBeLessThan(0.12);
    }
  });
  it('a pull draws in as fast', () => {
    const w = longRoom();
    const me = put(w, 'vacuum', 5, 5, { hidden: false });
    const other = decoy(w, 'pouf', 9, 5);
    const by = alone({ vacuum: { 'skill.suck.range': 6, 'skill.suck.pull': 2, 'skill.vacuuming.seconds': 2 } });
    run(w, 1.4, press(me, 'skill'), by);
    const before = other.x;
    run(w, 0.5, undefined, by);
    expect((before - other.x) / 0.5).toBeCloseTo(2, 1);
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
    expect(readTuning(file({ sofa: { 'attack.active.dash': 6, 'attack.active.seconds': 0.1 } })).issues).toEqual([
      'sofa.attack.active.dash: goes at most 1 metres in 0.1 seconds',
    ]);
    // The distance may be the usual one: what counts is that the two do not go together.
    expect(readTuning(file({ sofa: { 'attack.active.seconds': 0.1 } })).issues).toHaveLength(1);
    expect(readTuning('{').issues).toEqual(['the file is not valid JSON']);
    expect(readTuning('{"numbers":{}}').issues.length).toBeGreaterThan(0);
  });

  it('that is newer than the program is used without what the program does not know', () => {
    const newer = JSON.stringify({ ...JSON.parse(file({ vacuum: { speed: 2, wings: 3 }, lamp: { hp: 50 } })), note: 'from the future' });
    expect(readPublished(newer)).toEqual({ numbers: { vacuum: { speed: 2 } }, skipped: ['vacuum.wings', 'lamp.hp'] });
  });

  it('that is published with a mistake is refused as a whole', () => {
    expect(readPublished(file({ vacuum: { speed: 2, hp: 9999 } }))).toEqual({ numbers: null, issues: ['vacuum.hp: must be from 1 to 400'] });
    expect(readPublished(file({ sofa: { speed: 2, 'attack.active.seconds': 0.05 } })).numbers).toBeNull();
    expect(readPublished('<html>')).toEqual({ numbers: null, issues: ['the file is not valid JSON'] });
    expect(readPublished('{"format":"scene"}').numbers).toBeNull();
  });

  it('that somebody is still working on keeps its mistakes, to be seen and mended', () => {
    const draft = { sofa: { 'attack.active.dash': 6, 'attack.active.seconds': 0.25, hp: 150, wings: 2 }, ghost: { hp: 1 } };
    expect(known(draft)).toEqual({ sofa: { 'attack.active.dash': 6, 'attack.active.seconds': 0.25, hp: 150 } });
  });

  it('keeps only what changes something', () => {
    expect(onlyChanges({ shared: { speed: 3 }, vacuum: { speed: 3, hp: 90 }, sofa: { hp: 1 } })).toEqual({ shared: { speed: 3 }, vacuum: { hp: 90 } });
  });

  it('that comes with this version is sound', () => {
    expect(readTuning(readFileSync(new URL('../content/tuning.json', import.meta.url), 'utf8')).issues).toEqual([]);
  });
});

describe('numbers that have been out in the world', () => {
  /** What every number was when it first appeared. */
  const first = JSON.parse(readFileSync(new URL('first_values.json', import.meta.url), 'utf8')) as Numbers;

  /** Every key that has ever been published. New ones are added when they are released, and none is ever taken out. */
  const ever = JSON.parse(readFileSync(new URL('ever_published.json', import.meta.url), 'utf8')) as Record<string, string[]>;

  it('are still understood under the names they had then', () => {
    // A key that disappears belongs into RENAMED, or whoever has published, kept or shared it gets an error.
    for (const [owner, keys] of Object.entries(ever)) {
      for (const key of keys) {
        const said = readTuning(file({ [owner]: { [key]: 1 } })).issues.filter((i) => i.includes('unknown'));
        expect(said, `${owner}.${key}`).toEqual([]);
      }
    }
    for (const owner of tuningOwners()) for (const { key } of dialsOf(owner)) expect(ever[owner], `${owner}.${key}`).toContain(key);
  });

  it('go along with a move that has become another one, and are passed over where a move is gone', () => {
    const old = {
      vacuum: { 'attack.suck.range': 3, 'skill.hit.damage': 9, speed: 2 },
      pouf: { 'skill.active.seconds': 0.7 },
      washer: { 'skill.hit.range': 2, 'skill.hit.damage': 5 },
    };
    expect(known(old)).toEqual({ vacuum: { 'skill.suck.range': 3, speed: 2 }, pouf: { 'skill.air.seconds': 0.7 }, washer: { 'skill.throw.damage': 5 } });
    expect(readTuning(file(old)).issues).toEqual([]);
    expect(readPublished(file(old))).toMatchObject({ skipped: [] });
  });

  it('keep their first values in the files, for a change belongs into tuning.json', () => {
    // Otherwise the history of the published numbers would not tell what was changed, and going back would not bring it back.
    for (const [owner, values] of Object.entries(known(first))) {
      const now = Object.fromEntries(dialsOf(owner).map((d) => [d.key, d.value]));
      expect(now, `${owner}: numbers of a finished piece; new ones are added to test/first_values.json`).toEqual(values);
    }
    expect(Object.keys(first).toSorted()).toEqual([SHARED, ...readyFurniture(), ADULT, BABY, DOG].toSorted());
  });

  it('move to their new names', () => {
    const names = { 'sofa.attack.hit.damage': 'attack.bump.damage' };
    expect(withNames({ sofa: { 'attack.hit.damage': 30, hp: 90 }, pouf: { 'attack.hit.damage': 5 } }, names)).toEqual({
      sofa: { 'attack.bump.damage': 30, hp: 90 },
      pouf: { 'attack.hit.damage': 5 },
    });
    expect(withNames({ sofa: { 'attack.bump.damage': 40, 'attack.hit.damage': 30 } }, names)).toEqual({ sofa: { 'attack.bump.damage': 40 } });
  });

  it('have the same mark only if they are the same', () => {
    expect(fingerprint({ sofa: { hp: 90, speed: 2 }, pouf: { hp: 80 } })).toBe(fingerprint({ pouf: { hp: 80 }, sofa: { speed: 2, hp: 90 } }));
    const others: Numbers[] = [{}, { sofa: { hp: 90 } }, { sofa: { hp: 91 } }, { pouf: { hp: 90 } }, { sofa: { hp: 90, speed: 2 } }];
    expect(new Set(others.map(fingerprint)).size).toBe(others.length);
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
      const { mode } = endlessRules(modeById('classic+babies+pets'));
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
});

it('the version told to clients is the version of the package', () => {
  expect(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version).toBe(CORE_VERSION);
});
