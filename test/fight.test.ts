import { describe, expect, it } from 'vitest';
import { decoy, house, kinds, press, put, run, still, walk, worldOf } from './helpers.ts';

describe('hiding', () => {
  it('takes one and a half seconds standing still', () => {
    const w = worldOf();
    const b = put(w, 'sofa', 6, 5, { hidden: false });
    run(w, 1.4, press(b, 'hide'));
    expect(b.actor!.hidden).toBe(false);
    run(w, 0.2);
    expect(b.actor!.hidden).toBe(true);
  });

  it('is broken off by moving and by being hurt, but not by being pushed', () => {
    const w = worldOf();
    const mover = put(w, 'pouf', 2, 2, { hidden: false });
    run(w, 1, press(mover, 'hide'));
    run(w, 0.1, walk(mover, 1, 0));
    run(w, 3);
    expect(mover.actor!.hidden).toBe(false);

    const victim = put(w, 'pouf', 6, 5, { hidden: false, hp: 100 });
    const foe = put(w, 'fridge', 5, 5);
    run(w, 1, (_t, i) => [
      [victim, i === 0 ? { ...still, press: 'hide' } : still],
      [foe, i === 0 ? { ...still, press: 'attack' } : still],
    ]);
    run(w, 3);
    expect(victim.actor!.hidden).toBe(false);

    const pushed = put(w, 'pouf', 3, 8, { hidden: false });
    const pusher = put(w, 'pouf', 2, 8);
    run(w, 3.2, (_t, i) => [
      [pushed, i === 0 ? { ...still, press: 'hide' } : still],
      [pusher, { mx: 1, my: 0 }],
    ]);
    expect(pushed.x).toBeGreaterThan(3.5);
    expect(pushed.actor!.hidden).toBe(true);
  });
});

describe('attacks', () => {
  for (const kind of kinds) {
    it(`${kind} breaks a player in front with one use, not one behind, and can be seen coming`, () => {
      const w = worldOf();
      const a = put(w, kind, 6, 5);
      const front = put(w, 'pouf', 6 + a.hx + 0.5, 5);
      const behind = put(w, 'pouf', 6 - a.hx - 0.9, 5);
      run(w, 0.4, press(a, 'attack'));
      expect(w.bodies).toContain(front);
      expect(a.actor!.hidden).toBe(false);
      run(w, 2);
      expect(w.bodies).not.toContain(front);
      expect(w.bodies).toContain(behind);
    });
  }

  /** Whether an attack breaks a small player whose middle is `ahead` metres before and `aside` metres beside the attacker's. */
  const breaks = (kind: string, slot: 'attack' | 'skill', ahead: number, aside: number) => {
    const w = worldOf();
    const target = put(w, 'pouf', 6 + ahead, 5 + aside);
    run(w, 2.5, press(put(w, kind, 6, 5), slot));
    return !w.bodies.includes(target);
  };
  it.each([
    // With a pillow in a circle; falling over ahead.
    { kind: 'sofa', slot: 'skill', hit: [[1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]], missed: [[2, 0], [0, 2]] },
    { kind: 'fridge', slot: 'skill', hit: [[1.2, 0], [2.3, 0], [2, 0.5]], missed: [[2.8, 0], [1.5, 1], [-1, 0], [0, 1]] },
    // Its door, and laundry in three directions.
    { kind: 'washer', slot: 'attack', hit: [[0.8, 0], [1.1, 0], [0.7, 0.6]], missed: [[1.5, 0], [-0.9, 0], [0, 1]] },
    { kind: 'washer', slot: 'skill', hit: [[1, 0], [4.5, 0], [3.5, 1], [3.5, -1]], missed: [[5.3, 0], [2.5, 2], [-1, 0], [0, 1]] },
    // The brush on its pipe; drawing in from farther than it hurts.
    { kind: 'vacuum', slot: 'attack', hit: [[0.85, 0], [1.65, 0], [1.3, 0.45]], missed: [[1.9, 0], [1.2, 0.75], [-1, 0], [0, 1]] },
    { kind: 'vacuum', slot: 'skill', hit: [[0.9, 0], [2.3, 0], [2.2, 0.8]], missed: [[3.6, 0], [-1, 0], [0, 1.2]] },
    // The thump when it comes down; the run-up.
    { kind: 'pouf', slot: 'skill', hit: [[1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]], missed: [[1.5, 0], [0, 1.5]] },
    { kind: 'robot_vacuum', slot: 'attack', hit: [[0.8, 0], [3.4, 0]], missed: [[4, 0], [2, 0.9], [-0.9, 0]] },
  ] as const)("$kind's $slot reaches where it looks as if it did, and nowhere else", ({ kind, slot, hit, missed }) => {
    expect(hit.map(([x, y]) => breaks(kind, slot, x, y))).toEqual(hit.map(() => true));
    expect(missed.map(([x, y]) => breaks(kind, slot, x, y))).toEqual(missed.map(() => false));
  }); // prettier-ignore

  it('takes more hits where furniture is given more health', () => {
    const w = worldOf();
    const a = put(w, 'fridge', 6, 5);
    const b = put(w, 'pouf', 6.8, 5, { hp: 30 });
    run(w, 2, press(a, 'attack'));
    expect([b.actor!.hp, b.actor!.hidden]).toEqual([10, false]);
  });

  it('only shoves a decoy: it cannot be broken', () => {
    const w = worldOf();
    const a = put(w, 'sofa', 4, 5);
    const d = decoy(w, 'fridge', 5.4, 5);
    run(w, 40, () => [[a, { ...still, press: 'attack' }]]);
    expect(w.bodies).toContain(d);
    expect(d.x).toBeGreaterThan(5.6);
    expect(w.debris).toEqual([]);
  });

  it('breaks a player, who leaves debris', () => {
    const w = worldOf();
    const a = put(w, 'fridge', 6, 5);
    const b = put(w, 'pouf', 6.8, 5);
    const events = run(w, 1.5, press(a, 'attack'));
    expect(events.some((e) => e.type === 'eliminated' && e.body === b.id && e.by.includes(a.id))).toBe(true);
    expect(w.bodies).not.toContain(b);
    expect(w.debris.map((d) => d.kind)).toEqual(['pouf']);
    expect(w.out).toEqual([[b.id]]);
  });

  it('does not reach through walls or down from a counter', () => {
    const w = worldOf(house);
    const a = put(w, 'vacuum', 4.4, 5.5);
    const b = put(w, 'pouf', 5.45, 5.5);
    const high = put(w, 'vacuum', 1.5, 0.45, { z: 0.9, on: 'counter_1', turn: Math.PI / 2 });
    const low = put(w, 'pouf', 1.5, 1.2);
    run(w, 2, (_t, i) => [
      [a, i === 0 ? { ...still, press: 'attack' } : still],
      [high, i === 0 ? { ...still, press: 'attack' } : still],
    ]);
    expect(w.bodies).toEqual([a, b, high, low]);
  });

  it('is won by whoever started first where two charge into each other', () => {
    for (const first of [0, 1]) {
      const w = worldOf();
      const both = [put(w, 'pouf', 5, 5), put(w, 'pouf', 7.2, 5, { turn: Math.PI })];
      run(w, 1.5, (_t, i) => both.map((x, k) => [x, i === (k === first ? 0 : 2) ? { ...still, press: 'attack' } : still]));
      expect(w.out).toEqual([[both[1 - first]!.id]]);
      expect(w.broke).toEqual({ [both[first]!.id]: 1 });
    }
  });

  it('two that start and finish each other in the same tick both go out, sharing a rank', () => {
    const w = worldOf();
    const a = put(w, 'fridge', 6, 5);
    const b = put(w, 'fridge', 7.2, 5, { turn: Math.PI });
    run(w, 1.5, (_t, i) => [a, b].map((x) => [x, i === 0 ? { ...still, press: 'attack' } : still]));
    expect(w.out).toEqual([[a.id, b.id]]);
  });
});
