import { z } from 'zod';
import { forceAction, isSafe, toTicks } from './actions.ts';
import { moveUnderOwnPower } from './ground.ts';
import { length, rotate } from './math.ts';
import type { Body, Npc, World } from './model.ts';
import { panelOf } from './movers.ts';
import { solidsAround } from './near.ts';
import { findPath } from './paths.ts';
import { nextRandom } from './random.ts';
import { brain, reaction, type BrainContext, type Rules } from './rules.ts';
import { contact, distanceTo, outerRadius } from './shapes.ts';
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
  wasX: body.x,
  wasY: body.y,
  stuck: 0,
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
    const around = { ...person, r: person.r + TOUCH };
    for (const body of world.bodies) {
      if (
        !body.actor ||
        isSafe(world, body) ||
        Math.abs(body.z - person.z) > 0.3 ||
        gap(body, person) > outerRadius(around) + outerRadius(body) ||
        !contact(around, body)
      )
        continue;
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

/** Somebody is on the way because of this one, or in the house already. */
const isCaredFor = (world: World, { id }: Body) => world.summons.some((s) => s.source === id) || world.bodies.some((b) => b.npc?.source === id);

/**
 * Crawls about, rests, and turns away from whatever is in the way. Never goes over an edge. Once upset it cries until
 * somebody has soothed it, or for a while if nobody comes.
 */
export const wander = brain({
  name: 'wander',
  params: z.strictObject({ go: z.tuple([z.number(), z.number()]), rest: z.tuple([z.number(), z.number()]) }),
  think({ world, body, npc }, { go, rest }) {
    if (world.tick >= npc.until) {
      if (npc.state === 'cry' && isCaredFor(world, body)) return;
      if (npc.state === 'crawl' || npc.state === 'cry') return become(world, npc, 'sit', between(world, rest));
      turnAround(world, npc);
      become(world, npc, 'crawl', between(world, go));
    }
    if (npc.state !== 'crawl') return;
    const trial: Body = { ...body, npc: null };
    moveUnderOwnPower(world, trial, npc.wayX * body.speed, npc.wayY * body.speed);
    const gained = (trial.x - body.x) * npc.wayX + (trial.y - body.y) * npc.wayY;
    if (trial.fall || trial.z !== body.z || gained < (0.3 * body.speed) / world.hz) return turnAround(world, npc);
    Object.assign(body, trial, { npc });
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
  /** Seconds from catching to striking, and what it takes to enjoy that. */
  strike: z.number(),
  gloat: z.number(),
  /** Seconds it looks around when the target is gone. */
  puzzled: z.number(),
  /** Seconds until whoever was upset is quiet again. */
  soothe: z.number(),
  /** Share of its speed at which it goes when there is no hurry any more. */
  calm: z.number(),
  repath: z.number(),
});
/** Near enough to whoever cries, from middle to middle, metres. */
const BESIDE = 0.8;

/**
 * Comes in, goes for one target, breaks it, soothes whoever it was called for and everybody else who cries, and leaves
 * again. A target that hid in time, unseen and far enough away, is safe unless it shows itself while somebody is still
 * looking around.
 */
export const catcher = brain({
  name: 'catcher',
  params: catcherParams,
  think(context, p) {
    const { world, rules, body, npc } = context;
    const target = world.bodies.find((b) => b.id === npc.target);
    const source = world.bodies.find((b) => b.id === npc.source);
    if (npc.state === 'chase' && target && npc.knows && escaped(context, target, p)) npc.knows = false;
    if (npc.state === 'chase' && (!target || !npc.knows)) become(world, npc, 'search');
    if (
      (npc.state === 'search' || npc.state === 'puzzled') &&
      target?.actor &&
      !target.actor.hidden &&
      looksNow(world, body) &&
      sees(world, body, target, p.sight, p.eye)
    ) {
      npc.knows = true;
      become(world, npc, 'chase');
    }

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
        npc.target = null;
        return become(world, npc, 'gloat', p.gloat);
      case 'gloat':
        if (world.tick >= npc.until) become(world, npc, 'comfort');
        return;
      case 'search':
        if (source && gap(source, body) > BESIDE + 0.4 && walkTo(context, source, p.repath) === 'walks') return;
        return become(world, npc, 'puzzled', p.puzzled);
      case 'puzzled':
        if (world.tick >= npc.until) become(world, npc, 'comfort');
        return;
      case 'comfort': {
        npc.target = null;
        if (source?.npc?.state !== 'cry' && !turnToNextCrying(world, body)) return become(world, npc, 'leave');
        const crying = world.bodies.find((b) => b.id === npc.source)!;
        const way = gap(crying, body) <= BESIDE ? 'there' : walkTo(context, crying, p.repath, p.calm);
        if (way === 'walks') return;
        if (way === 'there') return become(world, npc, 'soothe', p.soothe);
        // No way there: then it has to stop by itself.
        npc.source = null;
        return become(world, npc, 'leave');
      }
      case 'soothe':
        if (source?.npc?.state === 'cry') {
          facing(body, source.x - body.x, source.y - body.y);
          if (world.tick < npc.until) return;
          become(world, source.npc, 'sit', 2);
        }
        return become(world, npc, 'comfort');
      case 'leave':
        if (length(npc.homeX - body.x, npc.homeY - body.y) > 0.5 && walkTo(context, { x: npc.homeX, y: npc.homeY, z: npc.homeZ }, p.repath, p.calm) === 'walks')
          return;
        world.bodies = world.bodies.filter((b) => b !== body);
    }
  },
});
const gap = (a: Body, b: Body) => length(a.x - b.x, a.y - b.y);

/** The nearest of those who still cry and for whom nobody else is there. */
function turnToNextCrying(world: World, body: Body): boolean {
  const crying = world.bodies.filter((b) => b.npc?.state === 'cry' && !isCaredFor(world, b)).toSorted((a, b) => gap(a, body) - gap(b, body))[0];
  Object.assign(body.npc!, { source: crying?.id ?? null, path: [], pathTick: -1e9 });
  return crying !== undefined;
}

/** Looking around takes work, so everybody does it only now and then, and not all in the same tick. */
const LOOKS_EVERY = 6;
const looksNow = (world: World, body: Body) => (world.tick + body.id) % LOOKS_EVERY === 0;

const span = z.tuple([z.number(), z.number()]);
const hunterParams = z.strictObject({
  /** Seconds that it rests, and metres that it then walks to another place. */
  rest: span,
  roam: span,
  /** How far it sees, metres, and the cosine of half the angle. */
  sight: z.number(),
  view: z.number(),
  eye: z.number(),
  /** Seconds from noticing somebody to running. */
  notice: z.number(),
  /** Farther away than this, metres, it loses interest. */
  giveUp: z.number(),
  reach: z.number(),
  /** Seconds that a bite takes. Whoever gets out of reach meanwhile is not hurt. */
  bite: z.number(),
  happy: z.number(),
  /** Seconds it looks around when the target is gone. */
  puzzled: z.number(),
  /** Share of its speed at which it walks about. */
  calm: z.number(),
  repath: z.number(),
});
type HunterParams = z.infer<typeof hunterParams>;
/** Metres that are left between it and the furniture it walks around. */
const BERTH = 0.1;
/** As much of the house is looked through for a way as is worth it. */
const MOST_PLACES = 3000;

/**
 * Lives in the house, walks about and rests. Goes for furniture that it sees alive; hidden furniture is furniture. It loses
 * whoever hides out of its sight or gets far enough away, and cannot open doors.
 */
export const hunter = brain({
  name: 'hunter',
  params: hunterParams,
  think(context, p) {
    const { world, body, npc } = context;
    const isCalm = ['new', 'sit', 'stroll', 'puzzled'].includes(npc.state);
    if (isCalm && looksNow(world, body)) {
      const prey = nearestInView(world, body, p);
      if (prey) {
        Object.assign(npc, { target: prey.id, knows: true, path: [], pathTick: -1e9 });
        facing(body, prey.x - body.x, prey.y - body.y);
        return become(world, npc, 'notice', p.notice);
      }
    }
    const target = world.bodies.find((b) => b.id === npc.target);
    if (npc.target !== null && (!target || isLost(context, target, p))) return forget(world, npc, p);
    switch (npc.state) {
      case 'new':
        return become(world, npc, 'sit', between(world, p.rest));
      case 'sit':
      case 'puzzled':
      case 'happy':
        if (world.tick >= npc.until) strollOff(context, p);
        return;
      case 'stroll':
        if (followPath(context, p.calm, false) !== 'walks') become(world, npc, 'sit', between(world, p.rest));
        return;
      case 'notice':
        if (world.tick >= npc.until) become(world, npc, 'chase');
        return;
      case 'chase':
        if (isWithin(body, target!, p.reach)) return become(world, npc, 'bite', p.bite);
        if (!runAfter(context, target!, p)) forget(world, npc, p);
        return;
      case 'bite':
        facing(body, target!.x - body.x, target!.y - body.y);
        if (world.tick < npc.until) return;
        // A little farther than where it began, or hardly anybody would ever be caught.
        if (!isWithin(body, target!, p.reach + 0.15)) return become(world, npc, 'chase');
        world.damage.push({ to: target!.id, by: body.id, amount: Number.MAX_SAFE_INTEGER, cause: body.kind });
        npc.target = null;
        return become(world, npc, 'happy', p.happy);
    }
  },
});

/** Higher than this above its feet it cannot bite, metres. */
const JAWS = 0.5;
const isWithin = (body: Body, target: Body, reach: number) => Math.abs(target.z - body.z) <= JAWS && distanceTo(target, body.x, body.y) < reach;

function forget(world: World, npc: Npc, { puzzled }: HunterParams) {
  npc.target = null;
  npc.path = [];
  become(world, npc, 'puzzled', puzzled);
}

/** The nearest player's furniture that shows eyes where it looks. */
function nearestInView(world: World, body: Body, { sight, view, eye }: HunterParams): Body | null {
  const inFront = (b: Body) => {
    const far = gap(b, body);
    return far <= sight + Math.max(b.hx, b.hy) && (b.x - body.x) * body.ux + (b.y - body.y) * body.uy >= far * view;
  };
  const alive = world.bodies.filter((b) => b.actor && !b.actor.hidden && !isSafe(world, b) && inFront(b)).toSorted((a, b) => gap(a, body) - gap(b, body));
  return alive.find((b) => sees(world, body, b, sight, eye)) ?? null;
}

/** Whether the target has got away: far enough, or hidden just now where it could not be seen. */
function isLost({ world, body }: BrainContext, target: Body, { giveUp, sight, eye }: HunterParams) {
  if (gap(target, body) + 2 * Math.abs(target.z - body.z) > giveUp) return true;
  return target.actor?.hidden === true && target.actor.hiddenTick === world.tick && !sees(world, body, target, sight, eye);
}

/** Straight at the target where nothing is in between, and otherwise along a way. False if there is none. */
function runAfter(context: BrainContext, target: Body, { sight, eye, repath }: HunterParams): boolean {
  const { world, body, npc } = context;
  if (looksNow(world, body)) npc.knows = sees(world, body, target, sight, eye);
  if (npc.knows) {
    const { x, y } = body;
    const far = gap(target, body) || 1;
    const [wx, wy] = [((target.x - x) / far) * body.speed, ((target.y - y) / far) * body.speed];
    const trial: Body = { ...body, npc: null };
    moveUnderOwnPower(world, trial, wx, wy);
    // Not over an edge, and not against something low that can be seen over.
    if (!trial.fall && length(trial.x - x, trial.y - y) > (0.3 * body.speed) / world.hz) {
      npc.path = [];
      Object.assign(body, trial, { npc });
      return true;
    }
  }
  if (npc.path.length === 0 || world.tick - npc.pathTick >= toTicks(world, repath)) {
    npc.path = findPath(world, body, target, { most: MOST_PLACES }).slice(3);
    npc.pathTick = world.tick;
  }
  return followPath(context, 1, false) === 'walks';
}

function strollOff(context: BrainContext, { rest, roam }: HunterParams) {
  const { world, body, npc } = context;
  const storey = storeyOf(world.storeys, body.z);
  const floors = world.solids.filter((s) => s.stand && s.storey === storey && s.top === world.storeys[storey]);
  npc.path = [];
  for (let attempt = 0; attempt < 10 && floors.length > 0; attempt++) {
    const f = floors[Math.floor(nextRandom(world.random.play!) * floors.length)]!;
    const goal = { x: between(world, [f.x - f.hx, f.x + f.hx]), y: between(world, [f.y - f.hy, f.y + f.hy]), z: f.top };
    const far = length(goal.x - body.x, goal.y - body.y);
    if (far < roam[0] || far > roam[1]) continue;
    const avoid = world.bodies.filter((b) => !b.npc && sameStorey(world, b.z, body.z));
    npc.path = findPath(world, body, goal, { most: MOST_PLACES, avoid, berth: Math.min(body.hx, body.hy) + BERTH }).slice(3);
    break;
  }
  if (npc.path.length > 0) become(world, npc, 'stroll');
  else become(world, npc, 'sit', between(world, rest));
}

/** Whether the target has just got away: hidden, far enough from the source, and not in sight at that moment. */
function escaped({ world, body, npc }: BrainContext, target: Body, p: z.infer<typeof catcherParams>) {
  if (!target.actor?.hidden || target.actor.hiddenTick !== world.tick) return false;
  return farFromSource(world, npc.source, target, p.escape) && !sees(world, body, target, p.sight, p.eye);
}

function farFromSource(world: World, source: number | null, target: Body, distance: number) {
  const from = world.bodies.find((b) => b.id === source);
  return !from || !sameStorey(world, from.z, target.z) || length(from.x - target.x, from.y - target.y) >= distance;
}

/** Whether one of the people could see the target now, wherever they are looking. */
function sees(world: World, person: Body, target: Body, range: number, eyeHeight: number) {
  if (!sameStorey(world, person.z, target.z)) return false;
  const storey = storeyOf(world.storeys, person.z);
  const near = solidsAround(world, person.x, person.y, range);
  const fixed = near.filter((s) => s.blocksSight && s.storey === storey).map((s): Blocker => ({ ...s, key: s.id }));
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
function walkTo(context: BrainContext, goal: { x: number; y: number; z: number }, repath: number, share = 1): 'walks' | 'there' | 'lost' {
  const { world, body, npc } = context;
  if (world.tick - npc.pathTick >= toTicks(world, npc.path.length === 0 ? PAUSE : repath)) {
    const path = findPath(world, body, goal);
    npc.pathTick = world.tick;
    // The first place is where it stands already.
    npc.path = path.slice(3);
    if (npc.path.length === 0) return path.length === 0 ? 'lost' : 'there';
  }
  followPath(context, share, true);
  return 'walks';
}

/** Seconds that it walks against something before it gives up. */
const STUCK = 0.5;
/** The next bit of the path at a share of its speed. Whoever cannot open doors comes to a stop at one that is shut. */
function followPath({ world, body, npc }: BrainContext, share: number, opensDoors: boolean): 'walks' | 'there' | 'blocked' {
  if (npc.path.length === 0) {
    npc.stuck = 0;
    return 'there';
  }
  let left = (body.speed * share) / world.hz;
  const { x, y, z } = body;
  // Whoever is pushed back by furniture still moves in every tick, so what counts is how far it has got since a while ago.
  if (npc.stuck === 0) [npc.wasX, npc.wasY] = [x, y];
  if (++npc.stuck > toTicks(world, STUCK)) {
    const got = length(x - npc.wasX, y - npc.wasY);
    const wanted = left * (npc.stuck - 1);
    npc.stuck = 0;
    if (got < 0.3 * wanted) {
      npc.path = [];
      return 'blocked';
    }
  }
  while (left > 0 && npc.path.length > 0) {
    const [px, py, pz] = npc.path as [number, number, number];
    const d = length(px - body.x, py - body.y);
    if (d > 1e-6) facing(body, px - body.x, py - body.y);
    if (d > left) {
      const part = left / d;
      body.x += (px - body.x) * part;
      body.y += (py - body.y) * part;
      body.z += (pz - body.z) * part;
      break;
    }
    [body.x, body.y, body.z] = [px, py, pz];
    npc.path.splice(0, 3);
    left -= d;
  }
  if (opensDoors) openDoors(world, body);
  else if (
    world.movers.some((m) => contact({ ...body, hy: Math.min(body.hx, body.hy) }, panelOf(world, m)) && sameStorey(world, body.z, panelOf(world, m).bottom))
  ) {
    Object.assign(body, { x, y, z });
    npc.path = [];
    return 'blocked';
  }
  body.travelX = body.x - x;
  body.travelY = body.y - y;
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

/** Makes whoever was touched cry. */
export const upset = reaction({
  name: 'upset',
  /** Seconds after which it stops by itself. */
  params: z.strictObject({ seconds: z.number().positive() }),
  run({ world, person }, { seconds }) {
    const npc = person.npc!;
    if (npc.state === 'cry') npc.until = world.tick + toTicks(world, seconds);
    else become(world, npc, 'cry', seconds);
  },
});

/** Makes whoever was touched turn round to see who it was. Hidden furniture is nobody: turning to it would give it away. */
export const startle = reaction({
  name: 'startle',
  params: z.strictObject({}),
  run({ body, person }) {
    if (person.npc!.target === null && !body.actor!.hidden) facing(person, body.x - person.x, body.y - person.y);
  },
});

/** Somebody hears it and comes running, unless they are after the same furniture already. Whoever is in the house and has nobody to go after turns round at once. */
export const summon = reaction({
  name: 'summon',
  params: z.strictObject({ kind: z.string(), seconds: z.number().positive(), entrance: z.string(), escape: z.number() }),
  run({ world, body, person }, { kind, seconds }) {
    const coming = world.summons.some((s) => s.target === body.id) || world.bodies.some((b) => b.kind === kind && b.npc?.target === body.id);
    if (coming) return;
    world.events.push({ type: 'summoned', target: body.id, source: person.id });
    const free = world.bodies.filter((b) => b.kind === kind && b.npc?.target === null).toSorted((a, b) => gap(a, body) - gap(b, body))[0];
    if (!free) return void world.summons.push({ kind, tick: world.tick + toTicks(world, seconds), target: body.id, source: person.id, knows: true });
    Object.assign(free.npc!, { target: body.id, source: person.id, knows: true, path: [], pathTick: -1e9 });
    become(world, free.npc!, 'chase');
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
    body.npc = makeNpc(world, body, { state: 'chase', target: s.target, source: s.source, knows: s.knows });
    world.bodies.push(body);
  }
}

export const builtInBrains = [wander, catcher, hunter];
export const builtInReactions = [summon, startle, upset];
