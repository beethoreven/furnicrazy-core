import { describe, expect, it } from 'vitest';
import { allHouses, allModes, modeById } from '../content/index.ts';
import { createMatch, findPath, makeBody, makeNpc, viewOf, type Body, type World } from '../src/index.ts';
import { decoy, endlessRules, house, kinds, put, room, run, scene, still, walk, worldOf } from './helpers.ts';

const babies = endlessRules(modeById('babies'));
/** A baby that stays where it is. */
function baby(w: World, x: number, y: number, on = 'floor'): Body {
  const b = makeBody(babies.kinds.baby!, 500, x, y, 0, on, [1, 0], null);
  b.npc = makeNpc(w, b, { state: 'sit', until: 1e9 });
  w.bodies.push(b);
  return b;
}
const adults = (w: World) => w.bodies.filter((b) => b.kind === 'adult');
const go = (w: World, seconds: number, intents?: Parameters<typeof run>[2]) => run(w, seconds, intents, babies);

describe('babies', () => {
  it('wander through the house without leaving it, climbing or shoving anything', { timeout: 60_000 }, () => {
    for (const file of allHouses) {
      const s = scene(file);
      const { world } = createMatch(s, { ...babies, mode: { ...babies.mode, decoys: 6 } }, ['pouf', 'sofa'], kinds, 3);
      const before = world.bodies.filter((b) => !b.npc).map((b) => [b.id, b.x, b.y]);
      const starts = world.bodies.filter((b) => b.npc).map((b) => ({ b, x: b.x, y: b.y, z: b.z }));
      expect(starts.length).toBeGreaterThanOrEqual(3);
      go(world, 30);
      expect(
        starts.some(({ b, x, y }) => Math.hypot(b.x - x, b.y - y) > 0.5),
        file.id,
      ).toBe(true);
      for (const { b, z } of starts) expect(b.z).toBe(z);
      const decoys = world.bodies.filter((b) => !b.npc && !b.actor);
      for (const d of decoys) expect(before).toContainEqual([d.id, d.x, d.y]);
    }
  });

  it('start on a floor, not on a counter', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { world } = createMatch(house, { ...babies, mode: { ...babies.mode, decoys: 6 } }, ['pouf', 'sofa'], kinds, seed);
      for (const b of world.bodies.filter((x) => x.npc)) expect(b.z).toBe(0);
    }
  });

  it('can be seen like anybody, moving', () => {
    const w = worldOf();
    const me = put(w, 'vacuum', 5, 5);
    baby(w, 7, 5);
    expect(viewOf(w, babies, me).bodies).toMatchObject([{ kind: 'baby', alive: { action: { id: 'baby.sit' } } }]);
  });
});

describe('the adult', () => {
  it('comes through the front door and breaks whoever touched a baby', () => {
    const w = worldOf(house);
    const culprit = put(w, 'pouf', 3, 6, { on: 'hall' });
    baby(w, 3.7, 6, 'hall');
    const events = go(w, 0.5, walk(culprit, 1, 0));
    expect(events.filter((e) => e.type === 'summoned')).toHaveLength(1);
    expect(adults(w)).toHaveLength(0);
    go(w, 2);
    expect(adults(w)).toHaveLength(1);
    const later = go(w, 4);
    expect(later).toContainEqual({ type: 'eliminated', body: culprit.id, by: expect.any(Number), cause: 'adult' });
    expect(w.debris).toHaveLength(1);
    go(w, 6);
    expect(adults(w)).toHaveLength(0);
  });

  it('strikes on top of a counter as well', () => {
    const w = worldOf(house);
    const culprit = put(w, 'vacuum', 1.5, 0.45, { z: 0.9, on: 'counter_1' });
    const b = baby(w, 1.5, 2, 'kitchen');
    w.summons.push({ kind: 'adult', tick: 1, target: culprit.id, source: b.id, knows: true });
    go(w, 8);
    expect(w.bodies).not.toContain(culprit);
  });

  it('strikes in the middle of something too large to reach across', () => {
    const w = worldOf(
      room({
        objects: [{ id: 'stage', storey: 'ground', object: 'platform', at: [600, 500], turn: 0, size: [600, 260] }],
        zones: [{ id: 'south', surface: 'floor', area: [20, 700, 1160, 200], max: 9 }],
      }),
    );
    w.entrances = [{ x: 1, y: 1, z: 0, tags: ['adult'] }];
    const culprit = put(w, 'pouf', 6, 5, { z: 0.5, on: 'stage' });
    const b = baby(w, 3, 8);
    w.summons.push({ kind: 'adult', tick: 1, target: culprit.id, source: b.id, knows: true });
    go(w, 12);
    expect(w.bodies).not.toContain(culprit);
  });

  it('leaves again when there is no way at all', () => {
    const fence = { id: 'fence', storey: 'ground', path: [[600, 0], [600, 1000]] as [number, number][], thickness: 20, height: 240, look: 'plaster' }; // prettier-ignore
    const w = worldOf(room({ walls: [fence], zones: [{ id: 'west', surface: 'floor', area: [20, 20, 500, 960], max: 50 }] }));
    w.entrances = [{ x: 1, y: 1, z: 0, tags: ['adult'] }];
    const culprit = put(w, 'pouf', 10, 5);
    const b = baby(w, 11, 8);
    w.summons.push({ kind: 'adult', tick: 1, target: culprit.id, source: b.id, knows: true });
    go(w, 1);
    expect(adults(w)).toHaveLength(1);
    go(w, 8);
    expect(adults(w)).toHaveLength(0);
    expect(w.bodies).toContain(culprit);
  });

  it('finds a way from the front door into every room of every house', () => {
    for (const file of allHouses) {
      const w = worldOf(scene(file));
      const s = scene(file);
      for (const { id, area, top } of s.surfaces.filter((f) => s.storeys.includes(f.top))) {
        const middle = { x: (area[0] + area[2]) / 2, y: (area[1] + area[3]) / 2, z: top };
        expect(findPath(w, w.entrances[0]!, middle).length, `${file.id}: ${id}`).toBeGreaterThan(0);
      }
    }
  });

  it('is not interested in a decoy that a baby bumps into', () => {
    const w = worldOf();
    decoy(w, 'sofa', 6, 5);
    const b = baby(w, 6.8, 5);
    b.npc!.until = 0;
    expect(go(w, 20).filter((e) => e.type === 'touch' || e.type === 'summoned')).toEqual([]);
  });

  it('gets a hidden player whom a baby finds', () => {
    const w = worldOf(house);
    const hidden = put(w, 'pouf', 3, 6, { on: 'hall' });
    baby(w, 3.6, 6, 'hall');
    go(w, 9);
    expect(w.bodies).not.toContain(hidden);
  });

  describe('gives up on furniture that hid', () => {
    /** Hides at (x, y) after touching the baby at the front door. Returns whether it is still whole much later. */
    const hideAt = (x: number, y: number, on: string, arrives: number) => {
      const w = worldOf(house);
      const culprit = put(w, 'pouf', x, y, { hidden: false, on });
      const b = baby(w, 1.6, 7.5, 'hall');
      w.summons.push({ kind: 'adult', tick: arrives, target: culprit.id, source: b.id, knows: true });
      go(w, 25, (_t, i) => [[culprit, i === 0 ? { ...still, press: 'hide' } : still]]);
      expect(adults(w)).toHaveLength(0);
      return w.bodies.includes(culprit);
    };
    it('far away, before the adult gets there', () => expect(hideAt(11, 3, 'tatami', 75)).toBe(true));
    it('but not when the adult is at the door in time to see it', () => expect(hideAt(11, 3, 'tatami', 1)).toBe(false));
    it('but not close to the baby', () => expect(hideAt(3.6, 7.5, 'hall', 200)).toBe(false));
  });

  it('is not called twice for the same furniture', () => {
    const w = worldOf(house);
    const culprit = put(w, 'pouf', 11, 3, { on: 'tatami' });
    baby(w, 11, 3.7, 'tatami');
    const events = go(w, 2.5, (t) => [[culprit, { mx: 0, my: Math.floor(t * 4) % 2 ? -1 : 1 }]]);
    expect(events.filter((e) => e.type === 'summoned')).toHaveLength(1);
  });
});

describe('every mode in every house', () => {
  it('runs for a minute', { timeout: 20_000 }, () => {
    for (const { rules } of allModes) {
      for (const file of allHouses) {
        const r = endlessRules(rules);
        const { world, seats } = createMatch(scene(file), r, ['pouf', 'vacuum', 'fridge', 'sofa'], kinds, 9);
        run(world, 40, (t) => world.bodies.filter((b) => seats.includes(b.id)).map((b) => [b, { mx: Math.sin(t / 2 + b.id), my: Math.cos(t / 3 + b.id), press: Math.floor(t * 30) % 90 === 0 ? 'attack' : undefined }]), r); // prettier-ignore
        for (const b of world.bodies) expect(Number.isFinite(b.x + b.y + b.z)).toBe(true);
      }
    }
  });
});
