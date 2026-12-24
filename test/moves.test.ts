import { describe, expect, it } from 'vitest';
import { classic, dialsOf, type Numbers } from '../content/index.ts';
import { Computer, contact, describe as told, isBeneath, isCovered, step, viewOf, wholeView, type Body, type Intent, type World } from '../src/index.ts';
import { decoy, endlessRules, kinds, press, put, room, rules, run, still, walk, worldOf } from './helpers.ts';

const alone = (numbers: Numbers) => endlessRules(classic, numbers);
const wall = (x: number, height = 240) => ({ id: `wall_${x}`, storey: 'ground', path: [[x, 20], [x, 980]] as [number, number][], thickness: 20, height, look: 'plaster' }); // prettier-ignore
const left = [{ id: 'left', surface: 'floor', area: [20, 20, 460, 900] as [number, number, number, number], max: 50 }];

describe('drawing in while walking about', () => {
  it('goes on for as long as it is told, wherever the furniture turns meanwhile', () => {
    const w = worldOf();
    const me = put(w, 'vacuum', 6, 5);
    const behind = put(w, 'pouf', 3.2, 5);
    // Turns round once it has begun.
    run(w, 2.4, (_, i) => [[me, i === 0 ? { ...still, press: 'skill' } : { mx: i < 14 ? 0 : -1, my: 0 }]]);
    expect(w.bodies).not.toContain(behind);
    expect(me.x).toBeLessThan(5);
    const lasts = (numbers: Numbers) => {
      const v = worldOf();
      const b = put(v, 'vacuum', 6, 5);
      const rules = alone(numbers);
      run(v, 0.1, press(b, 'skill'), rules);
      let ticks = 3;
      while (b.actor!.action && ticks < 900) {
        run(v, 1 / 30, undefined, rules);
        ticks++;
      }
      return ticks / 30;
    };
    expect(lasts({ vacuum: { 'skill.vacuuming.seconds': 4 } }) - lasts({})).toBeCloseTo(2, 1);
  });

  it('turns only as fast as it is told', () => {
    const turned = (share: number) => {
      const w = worldOf();
      const me = put(w, 'vacuum', 6, 5);
      const by = alone({ vacuum: { 'skill.vacuuming.aim': share } });
      run(w, 0.6, (_, i) => [[me, i === 0 ? { ...still, press: 'skill' } : i < 13 ? still : { mx: 0, my: 1 }]], by);
      return me.uy;
    };
    expect(turned(0)).toBeCloseTo(0, 5);
    expect(turned(10)).toBeGreaterThan(0.1);
    expect(turned(10)).toBeLessThan(turned(100));
  });
});

describe('a run-up that gets faster and faster', () => {
  it('covers the distance that it is told, slowly at first', () => {
    const w = worldOf();
    const me = put(w, 'robot_vacuum', 2, 5);
    const by = alone({ robot_vacuum: { 'attack.ram.dash': 3, 'attack.ram.rush': 100 } });
    const way: number[] = [];
    run(w, 0.45, press(me, 'attack'), by);
    const from = me.x;
    for (let i = 0; i < 18; i++) {
      const x = me.x;
      run(w, 1 / 30, undefined, by);
      way.push(me.x - x);
    }
    expect(me.x - from).toBeCloseTo(3, 1);
    // On average 17 centimetres a tick.
    expect(way[2]).toBeLessThan(0.07);
    expect(way[15]).toBeGreaterThan(0.25);
  });
});

describe('laundry', () => {
  /** A washing machine that throws, with `target` in the way. */
  const throwing = (w: World) => ({ me: put(w, 'washer', 3, 5), target: put(w, 'pouf', 6.6, 5) });

  it('flies on by itself, and counts for whoever threw it even if they are broken by then', () => {
    const w = worldOf();
    const { me, target } = throwing(w);
    run(w, 0.62, press(me, 'skill'));
    expect(w.thrown.length).toBeGreaterThan(0);
    w.damage.push({ to: me.id, by: 0, amount: 1, cause: 'test' });
    run(w, 1 / 30);
    expect(w.bodies).not.toContain(me);
    expect(w.bodies).toContain(target);
    run(w, 1);
    expect(w.bodies).not.toContain(target);
    expect(w.broke[me.id]).toBe(1);
    // What had not been thrown yet never comes.
    expect(w.thrown.length).toBeLessThan(3);
  });

  it('is a shirt, trousers and underpants, which lie about for a while and hurt nobody any more', () => {
    const w = worldOf();
    const me = put(w, 'washer', 3, 5);
    run(w, 2.2, press(me, 'skill'));
    expect(w.thrown.map((t) => t.look)).toEqual(['shirt', 'trousers', 'underpants']);
    expect(w.thrown.every((t) => t.left === 0)).toBe(true);
    const over = put(w, 'pouf', w.thrown[0]!.x - 1, w.thrown[0]!.y);
    run(w, 0.8, walk(over, 1, 0));
    expect(w.bodies).toContain(over);
    run(w, 3);
    expect(w.thrown).toEqual([]);
  });

  it('is stopped by walls and shoves decoys, and flies over what is low', () => {
    const w = worldOf(room({ walls: [wall(500)], zones: left }));
    const { me, target } = throwing(w);
    run(w, 2, press(me, 'skill'));
    expect(w.bodies).toContain(target);
    expect(w.thrown.every((t) => t.x < 5)).toBe(true);

    const v = worldOf();
    const washer = put(v, 'washer', 3, 5);
    const d = decoy(v, 'pouf', 5, 5);
    run(v, 2, press(washer, 'skill'));
    expect(v.bodies).toContain(d);
    expect(d.x).toBeGreaterThan(5.2);
  });

  it('is told only to whoever can see it, without saying whose it is', () => {
    const w = worldOf(room({ walls: [wall(700)], zones: left }));
    const me = put(w, 'washer', 3, 5);
    const near = put(w, 'pouf', 3, 8);
    const beyond = put(w, 'pouf', 9, 5);
    run(w, 0.8, press(me, 'skill'));
    expect(viewOf(w, rules, near).thrown.map((t) => t.kind)).toEqual(['shirt', 'trousers']);
    expect(viewOf(w, rules, beyond).thrown).toEqual([]);
    for (const t of viewOf(w, rules, near).thrown) expect(Object.keys(t).toSorted()).toEqual(['facing', 'key', 'kind', 'x', 'y', 'z']);
  });

  it('comes in the number and at the pace that it is told', () => {
    const thrown = (numbers: Numbers, seconds: number) => {
      const w = worldOf();
      const me = put(w, 'washer', 3, 5);
      run(w, seconds, press(me, 'skill'), alone(numbers));
      return w.thrown.map((t) => t.look);
    };
    const five = { washer: { 'skill.throw.count': 5, 'skill.throw.every': 0.1, 'skill.throw.stays': 9 } };
    expect(thrown(five, 1.4)).toEqual(['shirt', 'trousers', 'underpants', 'shirt', 'trousers']);
    expect(thrown(five, 0.72)).toHaveLength(3);
    // More of them take longer, but come no faster.
    expect(dialsOf('washer', { washer: { 'skill.throw.count': 6 } }).find((d) => d.key === 'skill.throw.every')!.value).toBe(0.25);
  });
});

describe('going beneath furniture', () => {
  /** A robot that goes to the right and stops at `until`, with something in its way at 6. */
  const dive = (cover: (w: World) => Body, until = 6, seconds = 5) => {
    const w = worldOf();
    const me = put(w, 'robot_vacuum', 4, 5, { id: 1 });
    const over = cover(w);
    const way: string[] = [];
    run(w, seconds, (_, i) => {
      way.push([me.x, me.y, me.actor!.hidden, over.x, over.y, over.ux].join());
      return [[me, i === 0 ? { ...still, press: 'skill' } : { mx: me.x < until ? 1 : 0, my: 0 }]];
    });
    return { w, me, over, way };
  };
  const fakeSofa = (w: World) => decoy(w, 'sofa', 6, 5, { id: 2 });

  it('leaves whoever has not come out in time beneath, hidden', () => {
    const { me, over } = dive(fakeSofa);
    expect(me.x).toBeCloseTo(6, 0);
    expect([over.x, over.y]).toEqual([6, 5]);
    expect([me.actor!.hidden, me.actor!.action, me.low]).toEqual([true, null, true]);
    const outside = dive(fakeSofa, 4.5);
    expect([outside.me.actor!.hidden, outside.me.low]).toEqual([false, false]);
  });

  it('is the same beneath a hidden player as beneath a decoy, or it would tell who is who', () => {
    for (const kind of kinds) {
      const [real, fake] = [put, decoy].map((make) => dive((w) => make(w, kind, 6, 5, { id: 2 })).way);
      expect(real, kind).toEqual(fake);
    }
  });

  it('works under everything but another robot', () => {
    for (const kind of kinds) {
      const { me, over } = dive((w) => decoy(w, kind, 6, 5, { id: 2 }));
      expect(isBeneath(me, over), kind).toBe(kind !== 'robot_vacuum');
      if (kind === 'robot_vacuum') expect(over.x).toBeGreaterThan(6.1);
    }
  });

  it('lets it come out again whenever it wants to, but not in under anything else', () => {
    const { w, me, over } = dive(fakeSofa);
    run(w, 0.8, walk(me, -1, 0));
    expect(contact(me, over)).toBeNull();
    expect([me.low, me.actor!.hidden]).toEqual([false, false]);
    run(w, 1, walk(me, 1, 0));
    expect(over.x).toBeGreaterThan(6.2);
  });

  it('shows nothing of what is wholly beneath, and what sticks out looks like any robot', () => {
    const { w, me, over } = dive(fakeSofa);
    Object.assign(me, { x: 6, y: 5 });
    const near = put(w, 'pouf', 3.5, 5);
    const seen = () => viewOf(w, rules, near).bodies.filter((b) => b.kind === 'robot_vacuum');
    expect(isCovered(me, over)).toBe(true);
    expect(seen()).toEqual([]);
    expect(wholeView(w, rules).bodies.some((b) => b.key === me.id)).toBe(false);
    // Half of it comes out on the side of the other one.
    me.x = over.x - over.hx;
    const { key: _, ...looks } = seen()[0]!;
    const w2 = worldOf();
    const twin = decoy(w2, 'robot_vacuum', me.x, me.y, { turn: Math.atan2(me.uy, me.ux) });
    const { key: __, ...same } = told(w2, rules, twin);
    expect(looks).toEqual(same);
  });

  it('is found out when somebody shoves away what is above', () => {
    const { w, me, over } = dive(fakeSofa);
    const pusher = put(w, 'fridge', 6, 3.2);
    expect(viewOf(w, rules, pusher).bodies.some((b) => b.key === me.id)).toBe(false);
    run(w, 1.6, walk(pusher, 0, 1));
    expect(over.y).toBeGreaterThan(5.8);
    expect(viewOf(w, rules, pusher).bodies.some((b) => b.key === me.id)).toBe(true);
    // Nobody can tell from that whether it is somebody.
    expect(me.actor!.hidden).toBe(true);
  });

  it('can look out from there on all sides', () => {
    const { w, me, over } = dive(fakeSofa);
    Object.assign(me, { x: over.x, y: over.y });
    const beside = [[0, 1.2], [0, -1.2], [1.2, 0], [-1.2, 0]].map(([x, y]) => decoy(w, 'robot_vacuum', over.x + x!, over.y + y!)); // prettier-ignore
    expect(viewOf(w, rules, me).bodies.filter((b) => b.kind === 'robot_vacuum')).toHaveLength(beside.length);
  });

  it('is not noticed by the furniture that is above', () => {
    const { w, me } = dive((v) => put(v, 'sofa', 6, 5, { id: 2 }));
    Object.assign(me, { x: 6, y: 5 });
    expect(
      viewOf(
        w,
        rules,
        w.bodies.find((b) => b.id === 2)!,
      ).bodies.some((b) => b.key === me.id),
    ).toBe(false);
  });

  it('protects nobody from being struck', () => {
    const { w, me } = dive(fakeSofa);
    const foe = put(w, 'vacuum', 5, 5);
    run(w, 1, press(foe, 'attack'));
    expect(w.bodies).not.toContain(me);
  });
});

describe('a computer that can go beneath furniture', () => {
  it('does so to hide, now and then', () => {
    let beneath = 0;
    for (let seed = 0; seed < 6; seed++) {
      const w = worldOf();
      const me = put(w, 'robot_vacuum', 3, 5);
      for (const [x, y] of [[5, 5], [8, 3], [8, 7], [4, 8]]) decoy(w, 'sofa', x!, y!);
      const computer = new Computer(seed);
      for (let i = 0; i < 40 * 30; i++) {
        const intents = new Map<number, Intent>([[me.id, computer.next(w, rules, me)]]);
        step(w, endlessRules(classic), intents);
        if (me.actor!.hidden && me.low) {
          beneath++;
          break;
        }
      }
    }
    expect(beneath).toBeGreaterThan(2);
  });
}); // prettier-ignore
