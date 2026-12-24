import { describe, expect, it } from 'vitest';
import { contact, createMatch, nextRandom, step, type Intent, type Slot, type World } from '../src/index.ts';
import { allHouses } from '../content/index.ts';
import { house, kinds, rules, scene } from './helpers.ts';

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
  it('stay sound for a minute of random keys', { timeout: 30_000 }, () => {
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

  it('leave room to walk between any two pieces', () => {
    const roomy = scene(allHouses[1]!);
    for (let seed = 0; seed < 30; seed++) {
      const { world } = createMatch(roomy, rules, ['pouf', 'sofa', 'fridge', 'vacuum'], kinds, seed);
      expect(world.bodies.length).toBe(14);
      for (const a of world.bodies) {
        const near = world.bodies.filter((b) => b.id > a.id && Math.abs(a.z - b.z) < 0.5 && contact({ ...a, r: 0.85 }, b));
        expect(near, `seed ${seed}`).toEqual([]);
      }
    }
  });

  it('end when one player is left', () => {
    const { world, seats } = createMatch(house, rules, ['pouf', 'fridge'], kinds, 1);
    expect(world.winners).toBeNull();
    world.damage.push({ to: seats[0]!, by: seats[1]!, amount: 1000, cause: 'beaten' });
    step(world, rules, new Map());
    expect(world.winners).toEqual([seats[1]]);
    expect(world.out).toEqual([[seats[0]]]);
  });
});
