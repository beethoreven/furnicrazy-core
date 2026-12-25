import { describe, expect, it } from 'vitest';
import { extras, houses, modeWith } from '../content/index.ts';
import { contact, createMatch, floorOf, nextRandom, seedRandom, solidsNear, step, type Intent, type Slot, type World } from '../src/index.ts';
import { endlessRules, house, kinds, longHouse, room, rules, scene } from './helpers.ts';

/** Presses keys at random, more or less like somebody who has never played. */
function randomPlay(world: World, seats: number[]) {
  const random = world.random.play!;
  const held = new Map<number, Intent>();
  const slots: Slot[] = ['attack', 'skill', 'jump', 'hide'];
  return () => {
    for (const id of seats) {
      if (nextRandom(random) < 0.05) held.set(id, { mx: Math.floor(nextRandom(random) * 3) - 1, my: Math.floor(nextRandom(random) * 3) - 1 });
      const { mx, my } = held.get(id) ?? { mx: 0, my: 0 };
      held.set(
        id,
        nextRandom(random) < 0.04 ? { mx, my, press: slots[Math.floor(nextRandom(random) * slots.length)]! } : { mx, my, use: nextRandom(random) < 0.3 },
      );
    }
    step(world, rules, held);
  };
}
const eight = Array.from({ length: 8 }, (_, i) => kinds[i % kinds.length]!);

describe('whole matches', () => {
  it('stay sound for a minute of random keys', () => {
    for (let seed = 0; seed < 12; seed++) {
      const { world, seats } = createMatch(house, rules, eight, kinds, seed);
      const play = randomPlay(world, seats);
      const decoys = world.bodies.filter((b) => !b.actor).length;
      for (let i = 0; i < 1800; i++) play();
      for (const b of world.bodies) {
        expect(Number.isFinite(b.x + b.y + b.z), `seed ${seed}`).toBe(true);
        expect(b.x > 0 && b.x < house.size[0] && b.y > 0 && b.y < house.size[1], `${b.kind} at ${b.x}, ${b.y}, seed ${seed}`).toBe(true);
      }
      expect(world.bodies.filter((b) => !b.actor).length).toBe(decoys);
      expect(world.debris.length).toBe(world.out.flat().length);
    }
  });

  it('repeat exactly from the same seed, also from a JSON copy', () => {
    const [a, b] = [3, 3].map((seed) => createMatch(house, rules, eight, kinds, seed));
    const playA = randomPlay(a!.world, a!.seats);
    const playB = randomPlay(b!.world, b!.seats);
    for (let i = 0; i < 600; i++) {
      playA();
      playB();
    }
    expect(JSON.stringify(a!.world)).toBe(JSON.stringify(b!.world));
    const copy = JSON.parse(JSON.stringify(a!.world)) as World;
    const calm = new Map(a!.seats.map((id) => [id, { mx: 1, my: 0 }]));
    for (let i = 0; i < 200; i++) {
      step(a!.world, rules, calm);
      step(copy, rules, calm);
    }
    expect(JSON.stringify(copy)).toBe(JSON.stringify(a!.world));
  });

  it('start with whatever decoys fit when the house is crowded', () => {
    const crowded = { ...rules, mode: { ...rules.mode, decoys: 120 } };
    const { world, seats } = createMatch(house, crowded, eight, kinds, 2);
    expect(new Set(seats).size).toBe(8);
    expect(world.bodies.length).toBeGreaterThan(14);
    expect(new Set(world.bodies.map((b) => b.id)).size).toBe(world.bodies.length);
  });

  it('leave room to walk between any two pieces, or next to none', () => {
    let close = 0;
    for (let seed = 0; seed < 30; seed++) {
      const { world } = createMatch(longHouse, rules, ['pouf', 'sofa', 'fridge', 'vacuum'], kinds, seed);
      expect(world.bodies.length).toBe(4 + Math.round(1.5 * rules.mode.decoys));
      for (const a of world.bodies) {
        const near = world.bodies.filter((b) => b.id > a.id && Math.abs(a.z - b.z) < 0.5 && contact({ ...a, r: 0.85 }, b));
        close += near.length;
        for (const b of near) expect(contact(a, b), `seed ${seed}`).toBeNull();
      }
    }
    expect(close / 30).toBeGreaterThan(0.5);
    expect(close / 30).toBeLessThan(5);
  });

  it('begin with furniture everywhere: at walls, in ways, and close to each other', () => {
    let [pieces, atWall, inWay] = [0, 0, 0];
    for (const { scene: file } of houses) {
      const here = scene(file);
      const { world } = createMatch(here, rules, eight, kinds, 3);
      for (const b of world.bodies) {
        pieces++;
        const grown = { ...b, hx: b.hx + 0.012, hy: b.hy + 0.012 };
        if (solidsNear(world, b, 1).some((s) => s.top > b.z + 0.01 && s.bottom < b.z + b.height && contact(grown, s))) atWall++;
        const isInside = here.surfaces.some(({ top, area: [x0, y0, x1, y1] }) => Math.abs(top - b.z) < 0.01 && b.x > x0 + 1.1 && b.x < x1 - 1.1 && b.y > y0 + 1.1 && b.y < y1 - 1.1); // prettier-ignore
        if (!isInside) inWay++;
        if (b.z < 1) for (const { x, y } of here.entrances) expect(Math.hypot(b.x - x, b.y - y), file.id).toBeGreaterThan(1.2);
      }
    }
    // About a third of all people who hide do so right at a wall, whichever way they walk.
    expect(atWall / pieces).toBeGreaterThan(0.25);
    expect(atWall / pieces).toBeLessThan(0.5);
    expect(inWay / pieces).toBeGreaterThan(0.4);
  });

  it('say who is who by a draw of its own: the same house, other seats', () => {
    const [a, b] = [1, 2].map((n) => createMatch(house, rules, ['pouf', 'pouf', 'sofa'], kinds, (stream) => seedRandom(stream === 'seats' ? n : 9, stream)));
    const looks = (w: World) => w.bodies.map(({ id, kind, x, y, ux, uy }) => [id, kind, x, y, ux, uy]);
    expect(looks(a!.world)).toEqual(looks(b!.world));
    expect(a!.seats).not.toEqual(b!.seats);
  });

  it('hold no more than can be played with, however large the house claims to be', () => {
    const floor = { storey: 'ground', area: [0, 0, 4000, 4000] as [number, number, number, number], look: 'plank' };
    const surfaces = Array.from({ length: 60 }, (_, i) => ({ id: i === 0 ? 'floor' : `floor_${i}`, ...floor }));
    const huge = room({ size: [4000, 4000], surfaces, walls: [], zones: [{ id: 'all', surface: 'floor', area: [0, 0, 4000, 4000], max: 50 }, { id: 'more', surface: 'floor_1', area: [0, 0, 4000, 4000], max: 50 }, { id: 'most', surface: 'floor_2', area: [0, 0, 4000, 4000], max: 50 }] }); // prettier-ignore
    expect(floorOf(huge)).toBeCloseTo(1600);
    const all = endlessRules(modeWith(extras.map((e) => e.id)));
    const { world } = createMatch(huge, { ...all, mode: { ...all.mode, decoys: 40 } }, eight, kinds, 1);
    expect(world.bodies.filter((b) => !b.npc).length).toBeLessThanOrEqual(110);
    expect(world.bodies.filter((b) => b.npc).length).toBeLessThanOrEqual(32);
  });

  it('do not begin in a house with more walls than can be gone through', () => {
    const walls = Array.from({ length: 120 }, (_, i) => ({ id: `w${i}`, storey: 'ground', path: Array.from({ length: 30 }, (__, k) => [300 + 10 * (k >> 1), 300 + 4 * i + 2 * (((k + 1) >> 1) % 2)] as [number, number]), thickness: 4, height: 240, look: 'plaster' })); // prettier-ignore
    const dense = room({ walls, zones: [{ id: 'all', surface: 'floor', area: [460, 300, 300, 400], max: 50 }] });
    const began = performance.now();
    expect(() => createMatch(dense, rules, eight, kinds, 1)).toThrow('too complicated');
    expect(performance.now() - began).toBeLessThan(3000);
  });

  it('end when one player is left', () => {
    const { world, seats } = createMatch(house, rules, ['pouf', 'fridge'], kinds, 1);
    expect(world.over).toBe(false);
    world.damage.push({ to: seats[0]!, by: seats[1]!, amount: 1000, cause: 'beaten' });
    step(world, rules, new Map());
    expect(world.over).toBe(true);
    expect(world.out).toEqual([[seats[0]]]);
  });
});
