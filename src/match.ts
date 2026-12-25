import { separate, supportAt } from './ground.ts';
import { FACING_STEPS, stepToFacing, toCentimetre } from './math.ts';
import type { Actor, Body, Kind, Solid, World } from './model.ts';
import { solidsAround } from './near.ts';
import { nextRandom, randomFor, type RandomState, type Seed } from './random.ts';
import { ContentError, type Rules } from './rules.ts';
import { prepareWays } from './paths.ts';
import { makeNpc, nextBodyId } from './people.ts';
import type { Rect, Scene, Zone } from './scene/compile.ts';
import { sameStorey } from './storeys.ts';
import { contact, extent, outerRadius, type Placed } from './shapes.ts';

export const TICKS_PER_SECOND = 30;
/** Free space around furniture at the start, metres: enough to walk through between any two. */
const ROOMY = 0.9;
const TIGHT = 0.12;
/** A house too small for everybody makes do with less, for all pieces alike. */
const SPACES = [ROOMY, 0.6, 0.3, TIGHT];
/** With so many pieces left out at a time, a large house with little room to stand in is not tried again and again. */
const FEWER = 0.8;
/**
 * Shares of the pieces that are moved right up to a wall or a thing, and that stand close to another piece. People end up
 * in both places all the time, so if furniture never began there, that is how they would be found.
 */
const AGAINST = 0.38;
const BESIDE = 0.17;
/** How close that is, metres. */
const CLOSE = 0.4;
/** Furthest way to a wall, metres. */
const TO_WALL = 5;
/** In a passage, at least this much stays free beside a piece, metres: the widest furniture gets through. */
const PASSAGE = 1;
/** Kept free around the front door, metres. */
const FROM_ENTRANCE = 1.2;
/**
 * How much may be compared in search of places before a house counts as too complicated. Houses of players come with
 * whatever walls they like, and nothing else gets done while a place is looked for. Every house of the game needs less than
 * half of it, most of them less than a tenth.
 */
const MOST_WORK = 5_000_000;
/** What looking at a place costs even where there is nothing. */
const LEAST_WORK = 40;
interface Effort {
  left: number;
}
/** More than these no house gets, however large it is: everything is compared with everything else in every tick. */
const MOST_PIECES = 110;
const MOST_PEOPLE = 16;
/** What places are looked for in: a house, or a match that is being played in one. */
type Ground = Pick<Scene, 'zones' | 'clear'> & { entrances: { x: number; y: number; z: number }[] };
const LONG_AGO = -1e9;

const areaShape = (r: Rect): Placed => ({ x: (r[0] + r[2]) / 2, y: (r[1] + r[3]) / 2, ux: 1, uy: 0, hx: (r[2] - r[0]) / 2, hy: (r[3] - r[1]) / 2, r: 0 });

export function makeBody(kind: Kind, id: number, x: number, y: number, z: number, support: string, facing: [number, number], actor: Actor | null): Body {
  return {
    id,
    kind: kind.id,
    x,
    y,
    z,
    support,
    ux: facing[0],
    uy: facing[1],
    hx: kind.depth / 2,
    hy: kind.width / 2,
    r: 0,
    height: kind.height,
    mass: kind.mass,
    speed: kind.speed,
    turn: kind.turn,
    stepUp: kind.stepUp,
    vx: 0,
    vy: 0,
    travelX: 0,
    travelY: 0,
    fall: null,
    hitTick: LONG_AGO,
    low: false,
    actor,
    npc: null,
  };
}
export const makeActor = (kind: Kind): Actor => ({
  hp: kind.hp,
  hidden: true,
  hiddenTick: LONG_AGO,
  revealedTick: LONG_AGO,
  safeUntil: LONG_AGO,
  action: null,
  using: false,
  cooldowns: {},
});

export function createWorld(scene: Scene, seed: Seed): World {
  return {
    tick: 0,
    hz: TICKS_PER_SECOND,
    storeys: [...scene.storeys],
    entrances: structuredClone(scene.entrances),
    solids: structuredClone(scene.solids),
    movers: structuredClone(scene.movers),
    bodies: [],
    thrown: [],
    debris: [],
    repairs: [],
    zones: scene.zones,
    clear: scene.clear,
    damage: [],
    events: [],
    summons: [],
    touching: [],
    random: { placement: randomFor(seed, 'placement'), play: randomFor(seed, 'play') },
    out: [],
    broke: {},
    over: false,
  };
}

/**
 * Starts a match: one piece of furniture per player and as many decoys as the mode has, all hidden. Everything is placed by
 * one routine without knowing for whom it is. Only then a draw of its own says which pieces are the players', so that not even
 * whoever could work out how the house was furnished knows them.
 */
export function createMatch(scene: Scene, rules: Rules, picks: string[], decoyKinds: string[], seed: Seed): { world: World; seats: number[] } {
  const [least, most] = rules.mode.players;
  if (picks.length < least || picks.length > most) throw new ContentError([`${rules.mode.id} needs ${least} to ${most} players`]);
  for (const kind of [...picks, ...decoyKinds]) if (!Object.hasOwn(rules.kinds, kind)) throw new ContentError([`unknown furniture "${kind}"`]);

  const world = createWorld(scene, seed);
  const random = world.random.placement!;
  // Every kind that was picked has at least one decoy twin, otherwise it would stand out.
  const needed = [...picks, ...new Set(picks)];
  const wanted = Math.min(MOST_PIECES, picks.length + Math.round((rules.mode.decoys * floorOf(scene)) / 100));
  const extra = Math.max(0, wanted - needed.length);
  if (!furnish(world, scene, rules, needed, decoyKinds, extra, random)) throw new ContentError([`"${scene.id}" has no room for ${picks.length} players`]);
  const seats = seatPlayers(world, rules, picks, randomFor(seed, 'seats'));
  addPeople(world, scene, rules, random);
  if (rules.mode.people.length > 0) prepareWays(world);
  return { world, seats };
}

/** Which pieces belong to the players: any of the kind that each of them picked. */
function seatPlayers(world: World, rules: Rules, picks: string[], random: RandomState): number[] {
  return picks.map((kind) => {
    const free = world.bodies.filter((b) => b.kind === kind && !b.actor);
    const body = free[Math.floor(nextRandom(random) * free.length)]!;
    body.actor = makeActor(rules.kinds[kind]!);
    return body.id;
  });
}

/** Puts furniture into the house: at least what is needed, and as much more as there is room for. False if there is not enough. */
function furnish(world: World, scene: Scene, rules: Rules, needed: string[], decoyKinds: string[], extra: number, random: RandomState): boolean {
  // What is needed alone has its own share of the work, so that a house that was checked without decoys also starts with them.
  const [withMore, without]: [Effort, Effort] = [{ left: MOST_WORK }, { left: MOST_WORK }];
  for (const space of SPACES) {
    for (let more = extra; more > 0 && withMore.left > 0; more = Math.floor(more * FEWER)) {
      const kinds = Array.from({ length: more }, () => decoyKinds[Math.floor(nextRandom(random) * decoyKinds.length)]!);
      if (placeAll(world, scene, rules, needed, kinds, space, random, withMore)) return true;
    }
    if (placeAll(world, scene, rules, needed, [], space, random, without)) return true;
    if (without.left <= 0) throw new ContentError([`"${scene.id}" is too complicated`]);
  }
  return false;
}

/** False if something that is needed did not fit. */
function placeAll(world: World, scene: Scene, rules: Rules, needed: string[], more: string[], space: number, random: RandomState, effort: Effort): boolean {
  world.bodies = [];
  const list = [...needed, ...more];
  shuffle(list, random);
  // Large pieces first, while there is room for them. Pieces of one kind keep their shuffled order.
  const floorSpace = (kind: string) => rules.kinds[kind]!.width * rules.kinds[kind]!.depth;
  list.sort((a, b) => floorSpace(b) - floorSpace(a));
  const used = new Map<string, number>();
  const full = new Set<string>();
  for (const id of list) {
    // Where one of a kind finds no place, the next one hardly will.
    const body = full.has(id) ? null : placeOne(world, scene, rules.kinds[id]!, used, random, space, effort);
    if (body) world.bodies.push(body);
    else {
      full.add(id);
      if (world.bodies.filter((b) => b.kind === id).length < needed.filter((k) => k === id).length) return false;
    }
    if (effort.left <= 0) return false;
  }
  return true;
}

function placeOne(world: World, scene: Scene, kind: Kind, used: Map<string, number>, random: RandomState, space: number, effort: Effort): Body | null {
  const id = world.bodies.length + 1;
  const way = nextRandom(random);
  if (way < BESIDE) {
    const body = placeBeside(world, scene, kind, id, used, random, space, effort);
    if (body) return body;
  }
  const body = findPlace(world, scene, kind, id, used, random, space, effort);
  if (body && way >= BESIDE && way < BESIDE + AGAINST) moveToWall(world, scene, body, random, space, effort);
  return body;
}

/** Somewhere close to a piece that is there already. */
function placeBeside(world: World, scene: Scene, kind: Kind, id: number, used: Map<string, number>, random: RandomState, space: number, effort: Effort) {
  for (let attempt = 0; attempt < 40 && world.bodies.length > 0; attempt++) {
    const other = world.bodies[Math.floor(nextRandom(random) * world.bodies.length)]!;
    const [wx, wy] = anyFacing(random);
    const body = makeBody(kind, id, 0, 0, other.z, '', anyFacing(random), null);
    const away = extent(other, wx, wy) + extent(body, wx, wy) + nextRandom(random) * CLOSE;
    body.x = toCentimetre(other.x + wx * away);
    body.y = toCentimetre(other.y + wy * away);
    const zone = zoneAt(scene.zones, body);
    if (!zone || (used.get(zone.id) ?? 0) >= zone.max || !fits(world, scene, body, zone, space, effort, other)) continue;
    used.set(zone.id, (used.get(zone.id) ?? 0) + 1);
    return body;
  }
  return null;
}

/** Moves a piece any way until something fixed is in its way. It stays where it is if anything else always comes first. */
function moveToWall(world: World, scene: Scene, body: Body, random: RandomState, space: number, effort: Effort) {
  for (let attempt = 0; attempt < 5; attempt++) if (moveAgainst(world, scene, body, anyFacing(random), space, effort)) return;
}
function moveAgainst(world: World, scene: Scene, body: Body, [wx, wy]: [number, number], space: number, effort: Effort): boolean {
  const zone = zoneAt(scene.zones, body)!;
  const at = (far: number): Body => ({ ...body, x: toCentimetre(body.x + wx * far), y: toCentimetre(body.y + wy * far) });
  let there: Body | null = null;
  let far = 0;
  // First in large steps, then to the centimetre.
  for (const step of [0.1, 0.01]) {
    while (far + step <= TO_WALL) {
      const next = at(far + step);
      if (!fits(world, scene, next, zone, space, effort)) break;
      there = next;
      far += step;
    }
  }
  if (!there || !isStopped(world, at(far + 0.02))) return false;
  Object.assign(body, { x: there.x, y: there.y, support: there.support });
  return true;
}

const anyFacing = (random: RandomState) => stepToFacing(Math.floor(nextRandom(random) * FACING_STEPS));
const zoneAt = (zones: Zone[], { x, y, z }: Body) =>
  zones.find(({ area: [x0, y0, x1, y1], top }) => Math.abs(top - z) < 1e-6 && x >= x0 && x <= x1 && y >= y0 && y <= y1);
/** Whether something fixed is where the body is. */
function isStopped(world: World, body: Body) {
  const moved = { ...body };
  separate(moved, solidsAround(world, body.x, body.y, outerRadius(body) + 0.1));
  return Math.abs(moved.x - body.x) + Math.abs(moved.y - body.y) > 1e-9;
}

/** People who are in the house from the start. They cannot climb down from furniture, so they start on a floor. */
function addPeople(world: World, whole: Scene, rules: Rules, random: RandomState) {
  const zones = whole.zones.filter((z) => world.storeys.some((floor) => Math.abs(z.top - floor) < 1e-6));
  if (zones.length === 0) return;
  const scene = { ...whole, zones };
  const used = new Map<string, number>();
  for (const { kinds, count, every } of rules.mode.people) {
    const first = Math.floor(nextRandom(random) * kinds.length);
    for (let i = 0; i < Math.min(MOST_PEOPLE, Math.max(count, Math.round(floorOf(whole) / every))); i++) {
      const body = findPlace(world, scene, rules.kinds[kinds[(first + i) % kinds.length]!]!, nextBodyId(world), used, random, TIGHT);
      if (!body) continue;
      body.npc = makeNpc(world, body);
      world.bodies.push(body);
    }
  }
}

/** Square metres of all floors. Where one lies on another, that is only counted once. */
export const floorOf = (scene: Scene) =>
  scene.storeys.reduce((sum, top) => sum + unionOf(scene.surfaces.filter((s) => s.top === top && !s.id.endsWith('.top')).map((s) => s.area)), 0);

function unionOf(areas: Rect[]): number {
  const lines = (a: 0 | 1, b: 2 | 3) => [...new Set(areas.flatMap((r) => [r[a], r[b]]))].sort((p, q) => p - q);
  const [xs, ys] = [lines(0, 2), lines(1, 3)];
  let sum = 0;
  for (let i = 0; i + 1 < xs.length; i++) {
    const across = areas.filter((r) => r[0] <= xs[i]! && r[2] >= xs[i + 1]!);
    for (let j = 0; j + 1 < ys.length; j++) {
      if (across.some((r) => r[1] <= ys[j]! && r[3] >= ys[j + 1]!)) sum += (xs[i + 1]! - xs[i]!) * (ys[j + 1]! - ys[j]!);
    }
  }
  return sum;
}

function shuffle<T>(list: T[], random: RandomState) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(random) * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
}

export function findPlace(
  world: World,
  scene: Ground,
  kind: Kind,
  id: number,
  used: Map<string, number>,
  random: RandomState,
  space: number,
  effort: Effort = { left: MOST_WORK },
): Body | null {
  const sizeOf = ({ area: [x0, y0, x1, y1] }: Zone) => (x1 - x0) * (y1 - y0);
  const whole = scene.zones.reduce((sum, z) => sum + sizeOf(z), 0);
  for (let attempt = 0; attempt < 1000 && effort.left > 0; attempt++) {
    // Every square metre is as likely as any other.
    let left = nextRandom(random) * whole;
    const zone = scene.zones.find((z) => (left -= sizeOf(z)) < 0) ?? scene.zones[0]!;
    const x = toCentimetre(zone.area[0] + nextRandom(random) * (zone.area[2] - zone.area[0]));
    const y = toCentimetre(zone.area[1] + nextRandom(random) * (zone.area[3] - zone.area[1]));
    const body = makeBody(kind, id, x, y, zone.top, zone.surface, anyFacing(random), null);
    if ((used.get(zone.id) ?? 0) >= zone.max || !fits(world, scene, body, zone, space, effort)) continue;
    used.set(zone.id, (used.get(zone.id) ?? 0) + 1);
    return body;
  }
  return null;
}

/** `beside`: the piece that it may stand as close to as it likes. */
function fits(world: World, scene: Ground, body: Body, zone: Zone, space: number, effort: Effort, beside?: Body) {
  const ex = body.hx * Math.abs(body.ux) + body.hy * Math.abs(body.uy);
  const ey = body.hx * Math.abs(body.uy) + body.hy * Math.abs(body.ux);
  const [x0, y0, x1, y1] = zone.area;
  // In a whole room the walls say where it ends, and in a way out of it only the middle has to be inside.
  const [mx, my] = zone.wholeRoom ? [0, 0] : [ex, ey];
  if (body.x - mx < x0 || body.x + mx > x1 || body.y - my < y0 || body.y + my > y1) return false;
  if (scene.clear.some((c) => Math.abs(c.z - body.z) < 0.5 && contact(areaShape(c.area), body))) return false;
  effort.left -= LEAST_WORK + world.bodies.length;
  if (world.bodies.some((other) => sameStorey(world, other.z, body.z) && contact({ ...body, r: other === beside ? 0 : space }, other))) return false;
  const solids = solidsAround(world, body.x, body.y, outerRadius(body) + PASSAGE);
  // How long it takes to find out what blocks the way grows with the square of how much there is.
  effort.left -= solids.length ** 2;
  if (effort.left <= 0) return false;
  const trial = { ...body };
  separate(trial, solids);
  if (Math.abs(trial.x - body.x) + Math.abs(trial.y - body.y) > 1e-9) return false;
  const under = supportAt(body, body.x, body.y, solids);
  if (!under || Math.abs(under.top - zone.top) > 1e-6) return false;
  if (zone.wholeRoom && !leavesWay(scene, body, solids, ex, ey)) return false;
  body.support = under.id;
  return true;
}

/** Whether others still get past it, on one side at least, however narrow the place is, and the front door stays free. */
function leavesWay(scene: Ground, body: Body, solids: Solid[], ex: number, ey: number) {
  if (scene.entrances.some((e) => Math.abs(e.z - body.z) < 0.5 && contact({ x: e.x, y: e.y, ux: 1, uy: 0, hx: 0, hy: 0, r: FROM_ENTRANCE }, body)))
    return false;
  const walls = solids.filter((s) => s.blocksMove && s.top > body.z + body.stepUp && s.bottom < body.z + body.height);
  const isFree = (x: number, y: number, hx: number, hy: number) => !walls.some((s) => contact({ x, y, ux: 1, uy: 0, hx, hy, r: 0 }, s));
  const half = PASSAGE / 2;
  const [alongX, alongY] = [ex + half, ey + half];
  return (
    (isFree(body.x - alongX, body.y, half, ey) || isFree(body.x + alongX, body.y, half, ey)) &&
    (isFree(body.x, body.y - alongY, ex, half) || isFree(body.x, body.y + alongY, ex, half))
  );
}
