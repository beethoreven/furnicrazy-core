import { describe, expect, it } from 'vitest';
import type { Snapshot } from '../protocol/index.ts';
import { Filler, Slimmer } from '../protocol/index.ts';
import { createMatch, step, type Intent } from '../src/index.ts';
import { house, kinds, rules } from './helpers.ts';

/** A minute of somebody who walks, waits, strikes and hides, told in full. */
function told(): Snapshot[] {
  const { world, seats } = createMatch(house, rules, ['pouf', 'fridge'], kinds, 4);
  const list: Snapshot[] = [];
  for (let tick = 0; tick < 1800; tick++) {
    const intent: Intent = tick % 200 < 60 ? { mx: 1, my: tick % 400 < 200 ? 1 : -1 } : { mx: 0, my: 0, press: tick % 200 === 90 ? 'attack' : tick % 200 === 120 ? 'hide' : undefined };
    step(world, rules, new Map([[seats[0]!, intent]]));
    if (tick === 1200) world.bodies = world.bodies.filter((b) => b.id !== seats[0]);
    if (tick % 2 === 1) continue;
    const me = world.bodies.find((b) => b.id === seats[0]) ?? null;
    const on = tick % 100 === 0 ? [{ id: 5, kind: 'sofa', x: tick, y: 1, z: 0, facing: 3 }] : [];
    list.push(structuredClone({ t: 'snap', tick, ack: tick, spare: 0, me, back: null, broke: tick > 900 ? 1 : 0, on, off: tick % 300 === 0 ? [7] : [], debris: tick > 1200 ? [{ kind: 'pouf', x: 1, y: 2, z: 0, facing: 0 }] : [], movers: [['door', 0.5, tick > 600]] }));
  }
  return list;
} // prettier-ignore

describe('slim snapshots', () => {
  it('say as much as full ones, in far less', () => {
    const [slimmer, filler, full] = [new Slimmer(), new Filler(), told()];
    let [slim, whole] = [0, 0];
    for (const snapshot of full) {
      const text = JSON.stringify(slimmer.slim(structuredClone(snapshot)));
      expect(filler.fill(JSON.parse(text)), `tick ${snapshot.tick}`).toEqual(JSON.parse(JSON.stringify(snapshot)));
      slim += text.length;
      whole += JSON.stringify(snapshot).length;
    }
    expect(slim / whole).toBeLessThan(0.35);
  });

  it('begin again in full for whoever comes back', () => {
    const [slimmer, full] = [new Slimmer(), told()];
    for (const snapshot of full.slice(0, 50)) slimmer.slim(snapshot);
    slimmer.forget();
    expect(new Filler().fill(slimmer.slim(full[50]!))).toEqual(full[50]);
  });

  it('say once that somebody is out, and all of the furniture again once it is back', () => {
    const [slimmer, filler, [first]] = [new Slimmer(), new Filler(), told()];
    const out = { ...first!, me: null };
    const messages = [first!, out, out, first!].map((s) => slimmer.slim(s));
    expect(messages.map((m) => m.me === null)).toEqual([false, true, false, false]);
    expect(messages.map((m) => filler.fill(m).me)).toEqual([first!.me, null, null, first!.me]);
  });
});
