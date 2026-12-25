import { describe, expect, it } from 'vitest';
import { allHouses, breeds, classic, extras, modeById, modeWith } from '../content/index.ts';
import { createMatch, findPath, makeBody, makeNpc, viewOf, type Body, type World } from '../src/index.ts';
import { decoy, endlessRules, house, kinds, put, room, run, scene, still, tallHouse, walk, worldOf } from './helpers.ts';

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
  it('wander through the house without leaving it, climbing or shoving anything', () => {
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

describe('a dog that furniture is in the way of', () => {
  it('goes on to something else instead of walking on the spot', () => {
    const pets = endlessRules(modeById('pets'));
    const w = worldOf();
    const dog = makeBody(pets.kinds[breeds[0]!.id]!, 500, 3, 5, 0, 'floor', [1, 0], null);
    dog.npc = makeNpc(w, dog, { state: 'stroll', path: [9, 5, 0] });
    w.bodies.push(dog);
    for (const y of [3.4, 4.2, 5, 5.8, 6.6]) decoy(w, 'sofa', 5, y);
    run(w, 6, undefined, pets);
    expect(dog.x).toBeLessThan(5);
    let still = 0;
    for (let i = 0; i < 20 && dog.npc!.state === 'stroll'; i++) {
      const { x, y } = dog;
      run(w, 0.5, undefined, pets);
      if (dog.npc!.state === 'stroll' && Math.hypot(dog.x - x, dog.y - y) < 0.1) still++;
    }
    expect(still).toBeLessThan(3);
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
    expect(later).toContainEqual({ type: 'eliminated', body: culprit.id, by: [], cause: 'adult' });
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

describe('a baby that is touched', () => {
  const states = (w: World, b: Body, seconds: number, intents?: Parameters<typeof run>[2], by = babies) => {
    const seen: string[] = [];
    for (let i = 0; i < seconds * w.hz; i++) {
      run(w, 1 / w.hz, intents && ((t) => intents(t, i)), by);
      if (b.npc!.state !== seen.at(-1)) seen.push(b.npc!.state);
    }
    return seen;
  };
  const touched = () => {
    const w = worldOf(house);
    const culprit = put(w, 'pouf', 3, 6, { on: 'hall' });
    const b = baby(w, 3.7, 6, 'hall');
    b.npc!.until = 0;
    b.npc!.state = 'crawl';
    go(w, 0.5, walk(culprit, 1, 0));
    expect(b.npc!.state).toBe('cry');
    return { w, culprit, b };
  };

  it('cries until the adult has broken the furniture and soothed it, and only then the adult leaves', () => {
    const { w, culprit, b } = touched();
    const adult = () => adults(w)[0]?.npc?.state;
    const seen: string[] = [];
    for (let i = 0; i < 25 * w.hz; i++) {
      go(w, 1 / w.hz);
      const now = `${adult() ?? '-'} ${b.npc!.state === 'cry' ? 'cries' : 'quiet'}`;
      if (now !== seen.at(-1)) seen.push(now);
    }
    expect(w.bodies).not.toContain(culprit);
    expect(seen).toEqual(['- cries', 'chase cries', 'strike cries', 'gloat cries', 'comfort cries', 'soothe cries', 'comfort quiet', 'leave quiet', '- quiet']);
  });

  it('is soothed as well when the furniture has got away', () => {
    const w = worldOf(house);
    const culprit = put(w, 'pouf', 11, 3, { hidden: false, on: 'tatami' });
    const b = baby(w, 1.6, 7.5, 'hall');
    b.npc!.state = 'cry';
    w.summons.push({ kind: 'adult', tick: 75, target: culprit.id, source: b.id, knows: true });
    const seen = new Set<string>();
    go(w, 25, (_t, i) => {
      for (const { npc } of adults(w)) seen.add(npc!.state);
      return [[culprit, i === 0 ? { ...still, press: 'hide' } : still]];
    });
    expect([...seen]).toEqual(['chase', 'search', 'puzzled', 'comfort', 'soothe', 'leave']);
    expect(b.npc!.state).not.toBe('cry');
    expect(w.bodies).toContain(culprit);
  });

  it('has the adult see to all the others that cry before leaving', () => {
    const { w } = touched();
    const other = baby(w, 1.6, 7.5, 'hall');
    Object.assign(other, { id: 501 });
    Object.assign(other.npc!, { state: 'cry', until: 1e9 });
    go(w, 25);
    expect(other.npc!.state).not.toBe('cry');
    expect(adults(w)).toHaveLength(0);
  });

  it('stops by itself if nobody comes', () => {
    const { w, b } = touched();
    w.summons = [];
    expect(states(w, b, 24)).toEqual(['cry']);
    expect(states(w, b, 3)).not.toEqual(['cry']);
  });

  it('brings back an adult who is on the way out', () => {
    const w = worldOf(house);
    const b = baby(w, 3.7, 6, 'hall');
    const first = put(w, 'pouf', 3, 6, { on: 'hall' });
    go(w, 0.5, walk(first, 1, 0));
    let ticks = 0;
    while (adults(w)[0]?.npc?.state !== 'soothe' && ticks++ < 900) go(w, 1 / w.hz);
    const [adult] = adults(w);
    const second = put(w, 'pouf', b.x - 1.2, b.y, { on: 'hall' });
    go(w, 0.4, walk(second, 1, 0));
    expect(adult!.npc!.target).toBe(second.id);
    go(w, 4);
    expect(adults(w)).toEqual([adult]);
    expect(w.bodies).not.toContain(second);
    expect(b.npc!.state).toBe('cry');
  });
});

describe('dogs', () => {
  const pets = endlessRules(modeById('pets'));
  /** A dog that rests until something happens, looking to the right. */
  const dog = (w: World, x: number, y: number, breed = 'shiba') => {
    const b = makeBody(pets.kinds[breed]!, 600, x, y, 0, 'floor', [1, 0], null);
    b.npc = makeNpc(w, b, { state: 'sit', until: 1e9 });
    w.bodies.push(b);
    return b;
  };
  const live = (w: World, seconds: number, intents?: Parameters<typeof run>[2], by = pets) => run(w, seconds, intents, by);

  it('of every breed go for furniture that shows its eyes in front of them, and break it for nobody', () => {
    for (const { id } of breeds) {
      const w = worldOf();
      const b = dog(w, 3, 5, id);
      const prey = put(w, 'pouf', 7, 5, { hidden: false });
      expect(live(w, 4)).toContainEqual({ type: 'eliminated', body: prey.id, by: [], cause: id });
      expect(b.npc!.state).toBe('happy');
      live(w, 4);
      expect(['sit', 'stroll']).toContain(b.npc!.state);
    }
  });

  it('take hidden furniture for furniture, also when they run into it, or they would tell who is who', () => {
    const way = (make: typeof put) => {
      const w = worldOf();
      const b = dog(w, 3, 5);
      make(w, 'sofa', 5, 5, { id: 7 });
      Object.assign(b.npc!, { state: 'stroll', path: [9, 5, 0] });
      const places: string[] = [];
      for (let i = 0; i < 240; i++) {
        live(w, 1 / w.hz);
        places.push([b.x, b.y, b.ux, b.uy, b.npc!.state].join());
      }
      expect(b.x).toBeGreaterThan(6);
      return places;
    };
    expect(way(put)).toEqual(way(decoy));
  });

  it('do not notice what is behind them, or too far away, or behind a wall', () => {
    const w = worldOf(room({ walls: [{ id: 'mid', storey: 'ground', path: [[600, 20], [600, 980]], thickness: 20, height: 240, look: 'plaster' }], zones: [{ id: 'west', surface: 'floor', area: [20, 20, 560, 960], max: 50 }] })); // prettier-ignore
    const b = dog(w, 4, 5);
    put(w, 'pouf', 2, 5, { hidden: false });
    put(w, 'pouf', 8, 5, { hidden: false });
    live(w, 3);
    expect(b.npc!.state).toBe('sit');
    const v = worldOf();
    const far = dog(v, 2, 5);
    put(v, 'pouf', 8.5, 5, { hidden: false });
    live(v, 3);
    expect(far.npc!.state).toBe('sit');
  });

  it('turn round to whoever bumps into them', () => {
    const w = worldOf();
    dog(w, 5, 5);
    const prey = put(w, 'pouf', 3.5, 5, { hidden: false });
    live(w, 0.6, walk(prey, 1, 0));
    live(w, 3);
    expect(w.bodies).not.toContain(prey);
  });

  it('are slower than furniture, whatever that is tuned to', () => {
    expect(pets.kinds.shiba!.speed).toBeCloseTo(0.6 * pets.kinds.pouf!.speed, 5);
    const quick = endlessRules(modeById('pets'), { shared: { speed: 5 }, dog: { share: 50 } });
    for (const { id } of breeds) expect(quick.kinds[id]!.speed).toBeCloseTo(2.5, 5);
    const w = worldOf();
    const b = dog(w, 1, 5);
    const prey = put(w, 'pouf', 4, 5, { hidden: false });
    live(w, 2.5, walk(prey, 1, 0));
    expect(prey.x - b.x).toBeGreaterThan(4);
  });

  it('lose whoever gets far enough away', () => {
    const w = worldOf();
    const b = dog(w, 1, 5);
    const prey = put(w, 'pouf', 4, 5, { hidden: false });
    const near = endlessRules(modeById('pets'), { dog: { giveUp: 5 } });
    live(w, 0.6, walk(prey, 1, 0), near);
    expect(b.npc!.target).toBe(prey.id);
    live(w, 2.4, walk(prey, 1, 0), near);
    expect([b.npc!.target, b.npc!.state]).toEqual([null, 'puzzled']);
  });

  it('lose whoever hides where they cannot see it, but not whoever hides in front of them', () => {
    const chased = (walled: boolean) => {
      const walls = walled ? [{ id: 'mid', storey: 'ground', path: [[600, 20], [600, 700]] as [number, number][], thickness: 20, height: 240, look: 'plaster' }] : []; // prettier-ignore
      const w = worldOf(room({ walls, zones: [{ id: 'west', surface: 'floor', area: [20, 20, 560, 960], max: 50 }] }));
      const b = dog(w, 3, 3);
      const prey = put(w, 'pouf', 6.8, 3, { hidden: false });
      Object.assign(b.npc!, { state: 'chase', target: prey.id });
      live(w, 9, (_t, i) => [[prey, i === 0 ? { ...still, press: 'hide' } : still]]);
      return { w, b, prey };
    };
    const lost = chased(true);
    expect(lost.w.bodies).toContain(lost.prey);
    expect(lost.b.npc!.target).toBeNull();
    const caught = chased(false);
    expect(caught.w.bodies).not.toContain(caught.prey);
  });

  it('cannot open doors, and give up in front of them', () => {
    const w = worldOf(house);
    const door = w.movers[0]!;
    const at = { x: door.homeX, y: door.homeY };
    const b = makeBody(pets.kinds.shiba!, 600, at.x - 1.5, at.y, 0, 'hall', [1, 0], null);
    const prey = put(w, 'pouf', at.x + 1.5, at.y, { hidden: false, on: 'tatami' });
    b.npc = makeNpc(w, b, { state: 'chase', target: prey.id });
    w.bodies.push(b);
    live(w, 6);
    expect(door.open).toBe(0);
    expect(w.bodies).toContain(prey);
    expect(b.x).toBeLessThan(at.x);
  });

  it('cannot bite whoever is up on a counter', () => {
    const w = worldOf(house);
    const prey = put(w, 'vacuum', 1.5, 0.45, { z: 0.9, on: 'counter_1', hidden: false });
    const b = makeBody(pets.kinds.poodle!, 600, 1.5, 2, 0, 'kitchen', [0, -1], null);
    b.npc = makeNpc(w, b, { state: 'chase', target: prey.id });
    w.bodies.push(b);
    live(w, 8);
    expect(w.bodies).toContain(prey);
  });

  it('go around a hole in the floor instead of falling into it', () => {
    const w = worldOf(tallHouse);
    const up = w.storeys[1]!;
    // Across the opening over the stairs, which can be seen across.
    const prey = put(w, 'pouf', 7.2, 1, { z: up, on: 'landing_middle', hidden: false });
    const b = makeBody(pets.kinds.shiba!, 700, 2.6, 1, up, 'landing_west', [1, 0], null);
    b.npc = makeNpc(w, b, { state: 'chase', target: prey.id });
    w.bodies.push(b);
    let lowest = up;
    for (let i = 0; i < 200; i++) {
      live(w, 1 / w.hz);
      lowest = Math.min(lowest, b.z);
      expect(b.fall).toBeNull();
    }
    // At most over the uppermost steps of the stairs.
    expect(lowest).toBeGreaterThan(up - 0.5);
    expect(b.x).toBeGreaterThan(3.3);
  });

  it('live in every house without leaving it, climbing or shoving anything', () => {
    for (const file of allHouses) {
      const { world } = createMatch(scene(file), pets, ['pouf', 'sofa'], kinds, 5);
      const all = world.bodies.filter((b) => b.npc).map((b) => ({ b, x: b.x, y: b.y }));
      expect(all.length, file.id).toBeGreaterThanOrEqual(2);
      const furniture = world.bodies.filter((b) => !b.npc).map((b) => ({ b, at: [b.x, b.y] }));
      let farthest = 0;
      for (let i = 0; i < 25; i++) {
        live(world, 1);
        for (const { b, x, y } of all) farthest = Math.max(farthest, Math.hypot(b.x - x, b.y - y));
      }
      expect(farthest, file.id).toBeGreaterThan(1.5);
      for (const { b } of all) expect([b.x > 0, b.x < file.size[0] / 100, b.y > 0, b.y < file.size[1] / 100]).toEqual([true, true, true, true]);
      for (const { b, at } of furniture) expect([b.x, b.y], file.id).toEqual(at);
    }
  });
});

describe('babies and dogs together', () => {
  it('have the adult come for furniture that a dog is after as well', () => {
    const both = endlessRules(modeById('classic+babies+pets'));
    const w = worldOf(house);
    const culprit = put(w, 'pouf', 3, 6, { on: 'hall' });
    baby(w, 3.7, 6, 'hall');
    const b = makeBody(both.kinds.husky!, 600, 1.2, 7.6, 0, 'hall', [1, 0], null);
    b.npc = makeNpc(w, b, { state: 'chase', target: culprit.id });
    w.bodies.push(b);
    const events = run(w, 0.5, walk(culprit, 1, 0), both);
    expect(events.filter((e) => e.type === 'summoned')).toHaveLength(1);
  });

  it('are the same mode in whatever order they are switched on', () => {
    expect(modeWith(['pets', 'babies'])).toEqual(modeWith(['babies', 'pets']));
    expect(modeById(modeWith(['pets', 'babies']).id)).toEqual(modeWith(['babies', 'pets']));
    expect(modeWith([])).toEqual(classic);
  });
});

describe('every mode in every house', () => {
  it('runs for a minute', () => {
    for (const rules of [classic, ...extras.map((e) => modeWith([e.id])), modeWith(extras.map((e) => e.id))]) {
      for (const file of allHouses) {
        const r = endlessRules(rules);
        const { world, seats } = createMatch(scene(file), r, ['pouf', 'vacuum', 'fridge', 'sofa'], kinds, 9);
        run(world, 40, (t) => world.bodies.filter((b) => seats.includes(b.id)).map((b) => [b, { mx: Math.sin(t / 2 + b.id), my: Math.cos(t / 3 + b.id), press: Math.floor(t * 30) % 90 === 0 ? 'attack' : undefined }]), r); // prettier-ignore
        for (const b of world.bodies) expect(Number.isFinite(b.x + b.y + b.z)).toBe(true);
      }
    }
  });
});
