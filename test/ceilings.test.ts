import { describe, expect, it } from 'vitest';
import { allHouses, classic, type Numbers } from '../content/index.ts';
import { createWorld, makeActor, makeBody, step, storeyOf, type Body, type Intent, type World } from '../src/index.ts';
import { endlessRules, kinds, scene, tallHouse } from './helpers.ts';

const alone = (numbers: Numbers) => endlessRules(classic, numbers);
/** A walk that turns every so often and jumps a lot, the same every time. */
function roam(
  numbers: Numbers,
  house: ReturnType<typeof scene>,
  kind: string,
  start: { x: number; y: number; z: number; on: string },
  seconds: number,
  seed: number,
  each: (me: Body, before: Body) => void,
) {
  const rules = alone(numbers);
  const world = createWorld(house, 1);
  const me = makeBody(rules.kinds[kind]!, 1, start.x, start.y, start.z, start.on, [1, 0], makeActor(rules.kinds[kind]!));
  world.bodies = [me];
  let random = seed;
  const next = () => (random = (random * 48271) % 2147483647) / 2147483647;
  let way = 0;
  for (let tick = 0; tick < seconds * world.hz; tick++) {
    if (tick % 12 === 0) way = next() * 2 * Math.PI;
    const intent: Intent = { mx: Math.cos(way), my: Math.sin(way), ...(tick % 7 === 0 && { press: tick % 14 === 0 ? 'jump' : 'skill' }) };
    const before = { ...me };
    step(world, rules, new Map([[1, intent]]));
    each(me, before);
  }
}
const zoneStart = (house: ReturnType<typeof scene>, i: number) => {
  const zone = house.zones[i % house.zones.length]!;
  return { x: (zone.area[0] + zone.area[2]) / 2, y: (zone.area[1] + zone.area[3]) / 2, z: zone.top, on: zone.surface };
};

describe('however high furniture can step', () => {
  const high: Numbers = Object.fromEntries(kinds.map((k) => [k, { stepUp: 0.6, 'jump.climb': 2, ...(k === 'pouf' && { 'skill.climb': 2 }) }]));

  it('it stays in the house', () => {
    for (const file of allHouses) {
      const house = scene(file);
      const [width, depth] = house.size;
      for (const [i, kind] of kinds.entries()) {
        roam(high, house, kind, zoneStart(house, i), 40, 11 + i, (me) => {
          const inside = me.x > 0 && me.x < width && me.y > 0 && me.y < depth;
          expect(inside, `${kind} is outside ${file.id} at ${me.x.toFixed(2)}, ${me.y.toFixed(2)}, ${me.z}`).toBe(true);
        });
      }
    }
  });

  it('it gets upstairs only by the stairs, not through the ceiling', () => {
    const house = tallHouse;
    const counter = house.surfaces.find((s) => s.id.startsWith('counter') && s.top < 1)!;
    const start = { x: (counter.area[0] + counter.area[2]) / 2, y: (counter.area[1] + counter.area[3]) / 2, z: counter.top, on: counter.id };
    for (const kind of ['pouf', 'vacuum']) {
      for (let seed = 1; seed <= 4; seed++) {
        roam(high, house, kind, start, 20, seed * 97, (me, before) => {
          const rose = storeyOf(house.storeys, me.z) > storeyOf(house.storeys, before.z);
          expect(rose && before.z < 1.9, `${kind} went from ${before.z} to ${me.z}`).toBe(false);
        });
      }
    }
  });

  it('it never ends up with its head in the floor above', () => {
    const house = tallHouse;
    const slabs = house.solids.filter((s) => s.stand && s.bottom > 1);
    const steps = house.solids.filter((s) => s.id.startsWith('steps_1'));
    const start = zoneStart(house, 0);
    expect(slabs.length * steps.length).toBeGreaterThan(0);
    for (const climb of [0.5, 1, 2]) {
      roam({ fridge: { stepUp: 0.6, 'jump.climb': climb } }, house, 'fridge', start, 60, 5, (me) => {
        if (me.z > 1.9 || me.fall) return;
        for (const s of slabs) {
          const over = Math.abs(me.x - s.x) < s.hx && Math.abs(me.y - s.y) < s.hy;
          expect(over && me.z + me.height > s.bottom + 1e-3, `head at ${(me.z + me.height).toFixed(2)}`).toBe(false);
        }
      });
    }
  });
});

it('a small climb is no less than an ordinary step', () => {
  const rules = alone({ pouf: { 'jump.climb': 0.05 } });
  const world = createWorld(scene(allHouses[0]!), 1);
  const me = makeBody(rules.kinds.pouf!, 1, 3, 3, 0, 'kitchen', [1, 0], makeActor(rules.kinds.pouf!));
  world.bodies = [me];
  step(world, rules, new Map([[1, { mx: 0, my: 0, press: 'jump' }]]));
  expect(me.stepUp).toBe(0.25);
});

it('a door is fully open and fully shut whatever time it takes', () => {
  for (const doorSeconds of [0.3, 0.7, 1, 1.1, 1.9, 3.3]) {
    const rules = alone({ shared: { doorSeconds } });
    const world = createWorld(scene(allHouses[0]!), 1);
    const door = world.movers[0]!;
    const sideways = Math.abs(door.travelX) > Math.abs(door.travelY);
    const kind = rules.kinds.pouf!;
    const me = makeBody(kind, 1, door.homeX + (sideways ? 0 : 0.7), door.homeY + (sideways ? 0.7 : 0), 0, 'floor', [1, 0], makeActor(kind));
    world.bodies = [me];
    const pull = () => {
      for (let i = 0; i < (doorSeconds + 0.6) * world.hz; i++) step(world, rules, new Map([[1, { mx: 0, my: 0, use: true }]]));
      step(world, rules, new Map());
      return door.open;
    };
    expect([pull(), pull(), pull()], `${doorSeconds} s`).toEqual([1, 0, 1]);
  }
});

describe('a door', () => {
  const rules = alone({});
  /** Shut, with one piece of furniture that has walked against it from the side. */
  const leaningOn = (id: string, away: number, turned: number) => {
    const world = createWorld(scene(allHouses[0]!), 1);
    const door = world.movers[0]!;
    const sideways = Math.abs(door.travelX) > Math.abs(door.travelY);
    const kind = rules.kinds[id]!;
    const me = makeBody(kind, 1, door.homeX + (sideways ? 0 : away), door.homeY + (sideways ? away : 0), turned, 'floor', [1, 0], makeActor(kind));
    world.bodies = [me];
    const walk = { mx: sideways ? 0 : -1, my: sideways ? -1 : 0 };
    for (let i = 0; i < 2 * world.hz; i++) step(world, rules, new Map([[1, walk]]));
    return { world, door };
  };
  const pull = (world: World) => {
    for (let i = 0; i < 4 * world.hz; i++) step(world, rules, new Map([[1, { mx: 0, my: 0, use: true }]]));
    step(world, rules, new Map());
  };

  it.each(Object.keys(rules.kinds).filter((id) => !rules.kinds[id]!.npc))('slides for a %s that leans against it', (id) => {
    for (let i = 0; i < 40; i++) {
      const { world, door } = leaningOn(id, 0.9 + (i % 8) * 0.013, (i * Math.PI) / 20);
      pull(world);
      expect(door.open, `turned by ${i * 9} degrees`).toBe(1);
    }
  });
  it('stops at whoever stands in its way', () => {
    const { world, door } = leaningOn('pouf', 0.9, 0);
    pull(world);
    const kind = rules.kinds.fridge!;
    world.bodies.push(makeBody(kind, 2, door.homeX, door.homeY, 0, 'floor', [1, 0], makeActor(kind)));
    pull(world);
    expect(door.open).toBeGreaterThan(0);
  });
});

it('babies do not change with what is tuned for furniture', () => {
  const { kinds: usual } = alone({});
  const { kinds: after } = alone({ shared: { turn: 200, stepUp: 0.6, mass: 100, eye: 2 } });
  expect(after.baby).toEqual(usual.baby);
  expect(after.adult).toEqual(usual.adult);
});
