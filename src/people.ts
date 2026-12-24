import { z } from 'zod';
import { forceAction, toTicks } from './actions.ts';
import { moveUnderOwnPower } from './ground.ts';
import { length, rotate } from './math.ts';
import type { Body, Npc, World } from './model.ts';
import { panelOf } from './movers.ts';
import { findPath } from './paths.ts';
import { nextRandom } from './random.ts';
import { brain, reaction, type BrainContext, type Rules } from './rules.ts';
import { contact, distanceTo } from './shapes.ts';
import { bodyKey, canSee, outlineOf, type Blocker } from './sight.ts';
import { sameStorey, storeyOf } from './storeys.ts';

export const nextBodyId = (world: World) => 1 + Math.max(0, ...world.bodies.map((b) => b.id), ...world.out.flat());

export const makeNpc = (world: World, body: Body, more: Partial<Npc> = {}): Npc => ({
  state: 'new',
  since: world.tick,
  wayX: body.ux,
  wayY: body.uy,
  until: 0,
  target: null,
  source: null,
  knows: true,
  path: [],
  pathTick: -1e9,
  homeX: body.x,
  homeY: body.y,
  homeZ: body.z,
  ...more,
});

function become(world: World, npc: Npc, state: string, seconds = 0) {
  npc.state = state;
  npc.since = world.tick;
  npc.until = world.tick + (seconds > 0 ? toTicks(world, seconds) : 0);
}
const between = (world: World, [low, high]: [number, number]) => low + nextRandom(world.random.play!) * (high - low);

/** Lets everybody who is not furniture do one tick of what they do. */
export function movePeople(world: World, rules: Rules) {
  // Whoever leaves replaces the list, so going through this one stays safe.
  for (const body of world.bodies) {
    if (!body.npc) continue;
    const ref = rules.kinds[body.kind]!.npc!.brain;
    rules.brains[ref.use]!.think({ world, rules, body, npc: body.npc }, ref.with);
  }
}

/** Notices when a player's furniture and one of the people begin to touch, and does what the mode wants done then. */
export function noticeTouches(world: World, rules: Rules) {
  const now: string[] = [];
  for (const person of world.bodies) {
    if (!person.npc) continue;
    const triggers = rules.mode.triggers.filter((t) => t.npc === person.kind);
    if (triggers.length === 0) continue;
    for (const body of world.bodies) {
      if (!body.actor || Math.abs(body.z - person.z) > 0.3 || !contact({ ...person, r: person.r + TOUCH }, body)) continue;
      const pair = `${body.id}:${person.id}`;
      now.push(pair);
      if (world.touching.includes(pair)) continue;
      world.events.push({ type: 'touch', body: body.id, npc: person.id });
      for (const trigger of triggers) for (const ref of trigger.do) rules.reactions[ref.use]!.run({ world, rules, body, person }, ref.with);
    }
  }
  world.touching = now;
}
/** Closer than this counts as touching, metres. */
const TOUCH = 0.04;

/** Crawls about, rests, and turns away from whatever is in the way. Never goes over an edge. */
export const wander = brain({
  name: 'wander',
  params: z.strictObject({ go: z.tuple([z.number(), z.number()]), rest: z.tuple([z.number(), z.number()]) }),
  think({ world, body, npc }, { go, rest }) {
    if (world.tick >= npc.until) {
      if (npc.state === 'crawl') return become(world, npc, 'sit', between(world, rest));
      turnAround(world, npc);
      become(world, npc, 'crawl', between(world, go));
    }
    if (npc.state !== 'crawl') return;
    const trial: Body = { ...body, npc: null };
    moveUnderOwnPower(world, trial, npc.wayX * body.speed, npc.wayY * body.speed);
    const gained = (trial.x - body.x) * npc.wayX + (trial.y - body.y) * npc.wayY;
    if (trial.fall || trial.z !== body.z || gained < (0.3 * body.speed) / world.hz) return turnAround(world, npc);
    moveUnderOwnPower(world, body, npc.wayX * body.speed, npc.wayY * body.speed);
  },
});
function turnAround(world: World, npc: Npc) {
  [npc.wayX, npc.wayY] = rotate(npc.wayX, npc.wayY, between(world, [1.2, 5]));
}

const catcherParams = z.strictObject({
  /** How far from the source the target must have hidden to get away, metres. */
  escape: z.number(),
  /** How far it sees, metres. */
  sight: z.number(),
  eye: z.number(),
  reach: z.number(),
  /** Seconds from catching to striking. */
  strike: z.number(),
  /** Seconds it looks around when the target is gone. */
  puzzled: z.number(),
  repath: z.number(),
});

/** Comes in, goes for one target, breaks it, and leaves again. A target that hid in time, unseen and far enough away, is safe. */
export const catcher = brain({
  name: 'catcher',
  params: catcherParams,
  think(context, p) {
    const { world, rules, body, npc } = context;
    const target = world.bodies.find((b) => b.id === npc.target);
    if (npc.state === 'new') become(world, npc, 'chase');
    if (npc.state === 'chase' && target && npc.knows && escaped(context, target, p)) npc.knows = false;
    if (npc.state === 'chase' && (!target || !npc.knows)) become(world, npc, target ? 'search' : 'leave');

    switch (npc.state) {
      case 'chase': {
        const near = sameStorey(world, body.z, target!.z) && distanceTo(target!, body.x, body.y) < p.reach;
        const way = near ? 'there' : walkTo(context, target!, p.repath);
        if (way === 'walks') return;
        if (way === 'lost') return become(world, npc, 'puzzled', p.puzzled);
        // Caught: wherever it stands, also in the middle of something large, there is no getting away from the blow.
        npc.wayX = target!.x - body.x;
        npc.wayY = target!.y - body.y;
        facing(body, npc.wayX, npc.wayY);
        forceAction(world, rules, target!, rules.kinds[target!.kind]!.fall.action);
        return become(world, npc, 'strike', p.strike);
      }
      case 'strike':
        if (world.tick < npc.until) return;
        if (target) world.damage.push({ to: target.id, by: body.id, amount: Number.MAX_SAFE_INTEGER, cause: body.kind });
        return become(world, npc, 'gloat', 0.8);
      case 'gloat':
        if (world.tick >= npc.until) become(world, npc, 'leave');
        return;
      case 'search': {
        const source = world.bodies.find((b) => b.id === npc.source);
        if (source && length(source.x - body.x, source.y - body.y) > 1.2 && walkTo(context, source, p.repath) === 'walks') return;
        return become(world, npc, 'puzzled', p.puzzled);
      }
      case 'puzzled':
        if (world.tick >= npc.until) become(world, npc, 'leave');
        return;
      case 'leave':
        if (length(npc.homeX - body.x, npc.homeY - body.y) > 0.5 && walkTo(context, { x: npc.homeX, y: npc.homeY, z: npc.homeZ }, p.repath) === 'walks') return;
        world.bodies = world.bodies.filter((b) => b !== body);
    }
  },
});

/** Whether the target has just got away: hidden, far enough from the source, and not in sight at that moment. */
function escaped({ world, body, npc }: BrainContext, target: Body, p: z.infer<typeof catcherParams>) {
  if (!target.actor?.hidden || target.actor.hiddenTick !== world.tick) return false;
  return farFromSource(world, npc.source, target, p.escape) && !personSees(world, body, target, p.sight, p.eye);
}

function farFromSource(world: World, source: number | null, target: Body, distance: number) {
  const from = world.bodies.find((b) => b.id === source);
  return !from || !sameStorey(world, from.z, target.z) || length(from.x - target.x, from.y - target.y) >= distance;
}

function personSees(world: World, person: Body, target: Body, range: number, eyeHeight: number) {
  if (!sameStorey(world, person.z, target.z)) return false;
  const storey = storeyOf(world.storeys, person.z);
  const fixed = world.solids.filter((s) => s.blocksSight && s.storey === storey).map((s): Blocker => ({ ...s, key: s.id }));
  const loose = world.bodies.filter((b) => b !== person && !b.npc && sameStorey(world, b.z, person.z)).map(outlineOf);
  const eye = { x: person.x, y: person.y, z: person.z + eyeHeight };
  return canSee(eye, range, { ...outlineOf(target), key: bodyKey(target.id) }, [...fixed, ...loose]);
}

function facing(body: Body, x: number, y: number) {
  const l = length(x, y);
  if (l < 1e-6) return;
  body.ux = x / l;
  body.uy = y / l;
}

/** Seconds between two looks for a way at the end of the last one. */
const PAUSE = 0.2;
/** Walks along a path, sliding doors open on the way, until it is as near as anybody can get, or there is no way. */
function walkTo({ world, body, npc }: BrainContext, goal: { x: number; y: number; z: number }, repath: number): 'walks' | 'there' | 'lost' {
  if (world.tick - npc.pathTick >= toTicks(world, npc.path.length === 0 ? PAUSE : repath)) {
    const path = findPath(world, body, goal);
    npc.pathTick = world.tick;
    // The first place is where it stands already.
    npc.path = path.slice(3);
    if (npc.path.length === 0) return path.length === 0 ? 'lost' : 'there';
  }
  let left = body.speed / world.hz;
  const { x, y } = body;
  while (left > 0 && npc.path.length > 0) {
    const [px, py, pz] = npc.path as [number, number, number];
    const d = length(px - body.x, py - body.y);
    if (d > 1e-6) facing(body, px - body.x, py - body.y);
    if (d > left) {
      const share = left / d;
      body.x += (px - body.x) * share;
      body.y += (py - body.y) * share;
      body.z += (pz - body.z) * share;
      break;
    }
    [body.x, body.y, body.z] = [px, py, pz];
    npc.path.splice(0, 3);
    left -= d;
  }
  body.travelX = body.x - x;
  body.travelY = body.y - y;
  openDoors(world, body);
  return 'walks';
}

/** Doors fly open in front of somebody in a hurry, whatever stands behind them. */
function openDoors(world: World, body: Body) {
  for (const mover of world.movers) {
    const panel = panelOf(world, mover);
    if (panel.storey !== storeyOf(world.storeys, body.z) || distanceTo({ ...panel, x: mover.homeX, y: mover.homeY }, body.x, body.y) > 1.1) continue;
    mover.open = Math.min(1, mover.open + 4 / world.hz);
    mover.opening = false;
    panel.x = mover.homeX + mover.travelX * mover.open;
    panel.y = mover.homeY + mover.travelY * mover.open;
  }
}

/** Somebody hears it and comes running, unless they are after the same furniture already. */
export const summon = reaction({
  name: 'summon',
  params: z.strictObject({ kind: z.string(), seconds: z.number().positive(), entrance: z.string(), escape: z.number() }),
  run({ world, body, person }, { kind, seconds }) {
    const coming = world.summons.some((s) => s.target === body.id) || world.bodies.some((b) => b.npc?.target === body.id);
    if (coming) return;
    world.summons.push({ kind, tick: world.tick + toTicks(world, seconds), target: body.id, source: person.id, knows: true });
    world.events.push({ type: 'summoned', target: body.id, source: person.id });
  },
});

/** Lets in whoever is due. Furniture that has hidden far enough away before anybody arrives is safe as well. */
export function admitPeople(world: World, rules: Rules, makeBody: (kind: string, id: number, x: number, y: number, z: number) => Body) {
  if (world.summons.length === 0) return;
  const settings = rules.mode.triggers.flatMap((t) => t.do).find((ref) => ref.use === summon.name)?.with as z.infer<typeof summon.params>;
  for (const s of world.summons) {
    const target = world.bodies.find((b) => b.id === s.target);
    if (target?.actor?.hidden && target.actor.hiddenTick === world.tick && farFromSource(world, s.source, target, settings.escape)) s.knows = false;
  }
  const due = world.summons.filter((s) => s.tick <= world.tick);
  world.summons = world.summons.filter((s) => s.tick > world.tick);
  for (const s of due) {
    const door = world.entrances.find((e) => e.tags.includes(settings.entrance)) ?? world.entrances[0];
    const place = door ?? world.bodies.find((b) => b.id === s.source) ?? { x: 0, y: 0, z: 0 };
    const body = makeBody(s.kind, nextBodyId(world), place.x, place.y, place.z);
    body.npc = makeNpc(world, body, { target: s.target, source: s.source, knows: s.knows });
    world.bodies.push(body);
  }
}

export const builtInBrains = [wander, catcher];
export const builtInReactions = [summon];
