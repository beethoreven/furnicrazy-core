import { describe, expect, it } from 'vitest';
import { houses, makeRules, modeFor, modeWith, readyFurniture, usualSettings } from '../content/index.ts';
import { Computer, createMatch, standings, step, takeOut, viewOf, type Body, type World } from '../src/index.ts';
import { bringBack } from '../src/repair.ts';
import { decoy, endlessRules, hold, house, longHouse, press, put, room, run, scene, walk, worldOf } from './helpers.ts';

const mode = modeWith(['repairs']);
const rules = makeRules(mode, {});
const endless = endlessRules(mode);
const breakIt = (w: World, body: Body, by = 0) => w.damage.push({ to: body.id, by, amount: 1, cause: 'test' });
const again = (w: World, { id }: Body) => w.bodies.find((b) => b.id === id);

/** Somebody who has just been repaired, and another player. */
function repaired() {
  const w = worldOf();
  const first = put(w, 'pouf', 3, 5, { id: 1 });
  const other = put(w, 'fridge', 10, 5, { id: 2 });
  breakIt(w, first, other.id);
  run(w, 3.1, undefined, endless);
  return { w, other, back: again(w, first)! };
}

describe('furniture that is repaired', () => {
  it('comes back after three seconds somewhere else, alive, and as the same player', () => {
    const w = worldOf();
    const a = put(w, 'pouf', 3, 5, { id: 1 });
    const b = put(w, 'sofa', 9, 5, { id: 2 });
    breakIt(w, a, b.id);
    run(w, 2.9, undefined, endless);
    expect(again(w, a)).toBeUndefined();
    run(w, 0.2, undefined, endless);
    const back = again(w, a)!;
    expect(back.kind).toBe('pouf');
    expect(back.actor!.hidden).toBe(false);
    expect([back.x, back.y]).not.toEqual([3, 5]);
    expect(w.broke).toEqual({ 2: 1 });
    // Whole again at the end is whole, but never to have been broken is worth more.
    expect(standings(w, rules).map((s) => [s.body, s.points])).toEqual([[2, 6], [1, 2]]); // prettier-ignore
  });

  it('comes back all over the house, also where it is full', () => {
    const kinds = readyFurniture();
    const { world, seats } = createMatch(house, endless, kinds, kinds, 3);
    const places = Array.from({ length: 30 }, () => {
      const me = world.bodies.find((b) => b.id === seats[1])!;
      me.actor!.safeUntil = 0;
      breakIt(world, me);
      run(world, 3.1, undefined, endless);
      return again(world, me)!;
    });
    const spread = (axis: 'x' | 'y') => Math.max(...places.map((p) => p[axis])) - Math.min(...places.map((p) => p[axis]));
    expect(Math.min(spread('x'), spread('y'))).toBeGreaterThan(4);
  });

  it('waits until there is room for it, and looks for that only a little in every tick', () => {
    const w = worldOf(room({ zones: [{ id: 'all', surface: 'floor', area: [100, 100, 110, 110], max: 50 }] }));
    const me = put(w, 'pouf', 5, 5);
    const inTheWay = decoy(w, 'fridge', 1.55, 1.55);
    breakIt(w, me);
    run(w, 3.5, undefined, endless);
    expect(again(w, me)).toBeUndefined();
    const effort = { left: 2000 };
    bringBack(w, endless, effort);
    expect(effort.left).toBeLessThanOrEqual(0);
    expect(effort.left).toBeGreaterThan(-1000);
    w.bodies = w.bodies.filter((b) => b !== inTheWay);
    run(w, 0.1, undefined, endless);
    expect(again(w, me)).toBeDefined();
  });

  it('cannot be hurt for three seconds, and shows that to others', () => {
    const { w, back, other } = repaired();
    Object.assign(back, { x: other.x - 2, y: other.y });
    expect(viewOf(w, endless, other).bodies[0]).toMatchObject({ kind: 'pouf', safe: true });
    breakIt(w, back, other.id);
    run(w, 2.8, undefined, endless);
    expect(again(w, back)).toBeDefined();
    run(w, 0.3, undefined, endless);
    expect(viewOf(w, endless, other).bodies[0]).not.toHaveProperty('safe');
    breakIt(w, back, other.id);
    run(w, 0.1, undefined, endless);
    expect(again(w, back)).toBeUndefined();
  });

  it('can walk and hide meanwhile, but not attack', () => {
    for (const slot of ['attack', 'skill'] as const) {
      const { w, back } = repaired();
      run(w, 0.5, press(back, slot), endless);
      expect(back.actor!.action, slot).toBeNull();
      run(w, 2.7, undefined, endless);
      run(w, 0.1, press(back, slot), endless);
      expect(back.actor!.action, slot).not.toBeNull();
    }
    const hider = repaired();
    run(hider.w, 1.6, press(hider.back, 'hide'), endless);
    expect(hider.back.actor!.hidden).toBe(true);
    const { w, back } = repaired();
    const { x } = back;
    run(w, 0.5, walk(back, x < 6 ? 1 : -1, 0), endless);
    expect(Math.abs(back.x - x)).toBeGreaterThan(0.5);
  });

  it('can slide a door meanwhile', () => {
    const w = worldOf(longHouse);
    const mover = w.movers[0]!;
    const panel = w.solids.find((s) => s.id === mover.id)!;
    const along = Math.abs(mover.travelX) > Math.abs(mover.travelY);
    const me = put(w, 'pouf', panel.x + (along ? 0 : 0.5), panel.y + (along ? 0.5 : 0), { hidden: false });
    me.actor!.safeUntil = w.tick + 90;
    run(w, 1, hold(me, Math.sign(mover.travelX), Math.sign(mover.travelY)), endless);
    expect(mover.open).toBeGreaterThan(0.3);
  });

  it('is not hunted any more by whoever was after it, and not noticed while it is safe', () => {
    const all = makeRules(modeWith(['pets', 'repairs']), {});
    const { world, seats } = createMatch(scene(houses[4]!.scene), all, ['pouf', 'sofa'], readyFurniture(), 4);
    const me = world.bodies.find((b) => b.id === seats[0])!;
    const hunter = world.bodies.find((b) => b.npc)!;
    Object.assign(hunter.npc!, { target: me.id, state: 'chase' });
    breakIt(world, me);
    for (let i = 0; i < 100; i++) step(world, all, new Map());
    expect(world.bodies.some((b) => b.id === me.id)).toBe(true);
    expect(world.bodies.every((b) => b.npc?.target !== me.id)).toBe(true);
  });

  it('does not come back when the player has left, also while it is away or safe', () => {
    for (const when of ['whole', 'away', 'safe']) {
      const w = worldOf();
      const a = put(w, 'pouf', 3, 5);
      put(w, 'sofa', 9, 5);
      put(w, 'sofa', 9, 8);
      if (when !== 'whole') breakIt(w, a);
      run(w, when === 'away' ? 1 : 3.5, undefined, endless);
      takeOut(w, a.id);
      run(w, 5, undefined, endless);
      expect(again(w, a), when).toBeUndefined();
      expect(
        standings(w, rules).find((s) => s.body === a.id),
        when,
      ).toMatchObject({ survived: false });
    }
  });
});

describe('a match with repairs', () => {
  it('goes on when only one is whole, until the time is up, even without a limit', () => {
    const w = worldOf();
    const a = put(w, 'pouf', 3, 5);
    put(w, 'sofa', 9, 5);
    breakIt(w, a);
    run(w, 1, () => [], rules);
    expect(w.over).toBe(false);
    run(w, 130, () => [], rules);
    expect(w.over).toBe(true);
    expect(modeFor({ ...usualSettings(), repairs: 'on', seconds: '0' }).seconds).toBe(720);
    expect(modeFor({ ...usualSettings(), seconds: '0' }).seconds).toBeNull();
  });

  it('is played by computers to the end, who come back again and again', () => {
    const all = makeRules(modeWith(['babies', 'pets', 'repairs']), {});
    const kinds = readyFurniture();
    const { world, seats } = createMatch(scene(houses[4]!.scene), all, [...kinds, 'sofa', 'pouf'], kinds, 11);
    Computer.prepare(world);
    const minds = seats.map((id, i) => [id, new Computer(i, { boldness: 0.8 })] as const);
    let broken = 0;
    while (!world.over) {
      step(world, all, new Map(minds.flatMap(([id, mind]) => world.bodies.filter((b) => b.id === id).map((b) => [id, mind.next(world, all, b)] as const))));
      broken += world.events.filter((e) => e.type === 'eliminated').length;
      expect(world.bodies.filter((b) => b.actor).length + world.repairs.length).toBe(8);
    }
    expect(broken).toBeGreaterThan(3);
    expect(world.tick).toBe(120 * 30);
    expect(standings(world, all)).toHaveLength(8);
  }, 30_000);
});
