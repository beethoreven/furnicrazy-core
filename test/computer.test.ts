import { describe, expect, it } from 'vitest';
import { classic, houses, makeRules, modeById, objectRules, readyFurniture } from '../content/index.ts';
import {
  Computer,
  compileScene,
  createMatch,
  makeBody,
  makeNpc,
  sceneSchema,
  step,
  withoutEnd,
  type Body,
  type Intent,
  type Temper,
  type World,
} from '../src/index.ts';
import { decoy, endlessRules, kinds, longHouse, put, room, worldOf } from './helpers.ts';

const rules = endlessRules(classic);
/** Lets computers play for some seconds, together with whoever stands still. */
function play(world: World, players: Map<number, Computer>, seconds: number, each: () => void = () => {}) {
  const presses: { by: number; press: string }[] = [];
  for (let i = 0; i < seconds * world.hz; i++) {
    const intents = new Map<number, Intent>();
    for (const [id, computer] of players) {
      const body = world.bodies.find((b) => b.id === id);
      if (!body) continue;
      const intent = computer.next(world, rules, body);
      if (intent.press && !body.actor!.action) presses.push({ by: id, press: intent.press });
      intents.set(id, intent);
    }
    step(world, rules, intents);
    each();
  }
  return presses;
}
const bold: Temper = { boldness: 1 };
const strikes = (presses: { press: string }[]) => presses.filter((p) => p.press !== 'hide');

describe('a computer player', () => {
  it.each(kinds)('goes for eyes that it sees, as a %s', (kind) => {
    const w = worldOf();
    const me = put(w, kind, 3, 5, { hidden: false });
    const foe = put(w, 'pouf', 7, 5, { hidden: false });
    // Somebody who walks about for a while before the match gets interesting.
    play(w, new Map([[me.id, new Computer(3, bold)]]), 25);
    expect(w.bodies).not.toContain(foe);
    expect(w.broke[me.id]).toBe(1);
  });

  it('takes its time before it does something about them', () => {
    const w = worldOf();
    const me = put(w, 'fridge', 5, 5);
    const foe = put(w, 'pouf', 6, 5, { hidden: false });
    play(w, new Map([[me.id, new Computer(1, bold)]]), 0.35);
    expect([me.actor!.hidden, w.bodies.includes(foe)]).toEqual([true, true]);
  });

  it('knows nothing of what it cannot see', () => {
    // A wall between the two, without a way around.
    const wall = { id: 'between', storey: 'ground', path: [[600, 20], [600, 980]] as [number, number][], thickness: 20, height: 240, look: 'plaster' }; // prettier-ignore
    const outer = { id: 'outer', storey: 'ground', path: [[0, 0], [1200, 0], [1200, 1000], [0, 1000], [0, 0]] as [number, number][], thickness: 20, height: 240, look: 'plaster' }; // prettier-ignore
    const w = worldOf(room({ walls: [outer, wall], zones: [{ id: 'left', surface: 'floor', area: [20, 20, 500, 900], max: 50 }] }));
    const me = put(w, 'vacuum', 5, 5);
    put(w, 'pouf', 7, 5, { hidden: false });
    expect(strikes(play(w, new Map([[me.id, new Computer(5, bold)]]), 40))).toEqual([]);
  });

  it('is not told by anything but eyes who is a player: what it does is the same beside a decoy', () => {
    const at = (isDecoy: boolean) => {
      const w = worldOf();
      const me = put(w, 'washer', 3, 5, { id: 1 });
      (isDecoy ? decoy : put)(w, 'pouf', 6, 5, { id: 2 });
      const way: string[] = [];
      play(w, new Map([[me.id, new Computer(8, bold)]]), 30, () => way.push(`${me.x.toFixed(2)},${me.y.toFixed(2)}`));
      return way;
    };
    // Until it strikes at it, if it ever does; a player would break then.
    const [player, other] = [at(false), at(true)];
    expect(player.slice(0, 400)).toEqual(other.slice(0, 400));
  });

  it('leaves alone whom it is told to, and everybody without any boldness', () => {
    for (const temper of [{ boldness: 0 }, { boldness: 1, spares: () => true }]) {
      const w = worldOf();
      const me = put(w, 'sofa', 3, 5);
      put(w, 'pouf', 6, 5, { hidden: false });
      const presses = play(w, new Map([[me.id, new Computer(2, temper)]]), 40);
      expect(strikes(presses)).toEqual([]);
      expect(presses.length).toBeGreaterThan(0);
    }
  });

  it('asks anew all the time whom it is to leave alone', () => {
    const w = worldOf();
    const me = put(w, 'sofa', 3, 5);
    const foe = put(w, 'pouf', 6, 5, { hidden: false });
    let isSpared = true;
    const players = new Map([[me.id, new Computer(2, { boldness: 1, spares: () => isSpared })]]);
    expect(strikes(play(w, players, 25))).toEqual([]);
    isSpared = false;
    play(w, players, 25);
    expect(w.bodies).not.toContain(foe);
  });

  it('changes places, slides doors open on its way, and hides again', () => {
    let doors = 0;
    let hidden = 0;
    const places = new Set<number>();
    for (let seed = 0; seed < 4; seed++) {
      const w = worldOf(longHouse);
      const { x, y } = longHouse.zones.map((z) => ({ x: (z.area[0] + z.area[2]) / 2, y: (z.area[1] + z.area[3]) / 2 }))[0]!;
      const me = put(w, 'pouf', x, y, { on: longHouse.zones[0]!.surface });
      let was = true;
      play(w, new Map([[me.id, new Computer(seed)]]), 60, () => {
        if (me.actor!.hidden && !was) {
          hidden++;
          places.add(Math.round(me.x));
        }
        was = me.actor!.hidden;
      });
      doors += w.movers.filter((m) => m.open > 0.5).length;
    }
    expect(hidden).toBeGreaterThan(6);
    expect(places.size).toBeGreaterThan(3);
    expect(doors).toBeGreaterThan(0);
  });

  it('does the same again with the same seed', () => {
    const at = () => {
      const w = worldOf();
      const players = new Map([1, 2, 3].map((id) => [put(w, kinds[id]!, 2 * id, 5, { id }).id, new Computer(id, bold)]));
      play(w, players, 30);
      return w.bodies.map((b) => [b.id, b.x, b.y]);
    };
    expect(at()).toEqual(at());
  });
});

describe('eight computers', () => {
  it('get about in every house, in every mode, without getting stuck', () => {
    for (const { scene: file } of houses) {
      const scene = compileScene(sceneSchema.parse(file), objectRules);
      const mode = withoutEnd(makeRules(modeById(file.id.length % 2 ? 'babies' : 'classic'), {}));
      const picks = Array.from({ length: 8 }, (_, i) => kinds[i % kinds.length]!);
      const { world, seats } = createMatch(scene, mode, picks, readyFurniture(), 4);
      const players = seats.map((id, i) => [id, new Computer(i)] as const);
      const walked = new Map<number, number>();
      for (let t = 0; t < 30 * world.hz; t++) {
        const intents = new Map<number, Intent>();
        for (const [id, computer] of players) {
          const body = world.bodies.find((b) => b.id === id);
          if (body) intents.set(id, computer.next(world, mode, body));
        }
        step(world, mode, intents);
        for (const b of world.bodies) if (b.actor) walked.set(b.id, (walked.get(b.id) ?? 0) + Math.hypot(b.travelX, b.travelY));
      }
      // Whoever is still there has been somewhere else.
      const left = world.bodies.filter((b) => b.actor).map((b) => walked.get(b.id)!);
      expect(left.filter((metres) => metres > 2).length, `${file.id}: ${left.map((m) => m.toFixed(1)).join(' ')}`).toBeGreaterThanOrEqual(left.length - 1);
    }
  });
});

describe('a computer among babies and dogs', () => {
  const all = endlessRules(modeById('classic+babies+pets'));
  const add = (w: World, kind: string, x: number, y: number, state: string, target: Body | null = null) => {
    const b = makeBody(all.kinds[kind]!, 900, x, y, 0, 'floor', [1, 0], null);
    b.npc = makeNpc(w, b, { state, until: 1e9, target: target?.id ?? null });
    w.bodies.push(b);
    return b;
  };
  const go = (w: World, me: Body, computer: Computer, seconds: number, each: () => void = () => {}) => {
    for (let i = 0; i < seconds * w.hz; i++) {
      step(w, all, new Map(w.bodies.includes(me) ? [[me.id, computer.next(w, all, me)]] : []));
      each();
    }
  };

  it('runs from a dog that is after it, and mostly gets away', () => {
    let safe = 0;
    for (let seed = 0; seed < 10; seed++) {
      const w = worldOf();
      const me = put(w, 'pouf', 7, 5, { hidden: false });
      add(w, 'shiba', 4, 5, 'chase', me);
      go(w, me, new Computer(seed), 6);
      if (w.bodies.includes(me)) safe++;
    }
    expect(safe).toBeGreaterThan(6);
  });

  it('stays where it is while it is hidden and a dog walks past', () => {
    const w = worldOf();
    const me = put(w, 'pouf', 6, 5);
    const dog = add(w, 'husky', 3, 7.5, 'stroll');
    dog.npc!.path = [10, 7.5, 0];
    go(w, me, new Computer(2), 1.9);
    expect([me.x, me.y, me.actor!.hidden]).toEqual([6, 5, true]);
  });

  it('walks around a baby', () => {
    let touched = 0;
    for (let seed = 0; seed < 12; seed++) {
      const w = worldOf();
      const me = put(w, 'pouf', 2, 5, { hidden: false });
      const foe = put(w, 'sofa', 9, 5, { hidden: false, turn: Math.PI });
      add(w, 'baby', 5.5, 5, 'sit');
      go(w, me, new Computer(seed, { boldness: 1 }), 8, () => (touched += w.events.filter((e) => e.type === 'touch' && e.body === me.id).length));
      expect(foe).toBeDefined();
    }
    expect(touched).toBeLessThan(4);
  });
});
