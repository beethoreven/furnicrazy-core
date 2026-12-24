import { separate, supportAt } from './ground.ts';
import { rotate, toCentimetre } from './math.ts';
import type { Actor, Body, Kind, World } from './model.ts';
import { nextRandom, seedRandom, type RandomState } from './random.ts';
import { ContentError, type Rules } from './rules.ts';
import { prepareWays } from './paths.ts';
import { makeNpc, nextBodyId } from './people.ts';
import type { Rect, Scene, Zone } from './scene/compile.ts';
import { sameStorey } from './storeys.ts';
import { contact, type Placed } from './shapes.ts';

export const TICKS_PER_SECOND = 30;
/** Free space around furniture at the start, metres: enough to walk through between any two. */
const ROOMY = 0.9;
const TIGHT = 0.12;
/** What has to be there makes do with less where a small house is full. Decoys are rather left out. */
const SPACES = [ROOMY, 0.6, 0.3, TIGHT];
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

export function createWorld(scene: Scene, seed: number): World {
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
    random: { placement: seedRandom(seed, 'placement'), play: seedRandom(seed, 'play') },
    out: [],
    broke: {},
    over: false,
  };
}

interface Piece {
  kind: string;
  /** Player's place in `picks`, or null for a decoy. */
  seat: number | null;
  /** The match cannot start without it. */
  needed: boolean;
}

/**
 * Starts a match: one piece of furniture per player and as many decoys as the mode has, all hidden.
 * Players and decoys go through one shuffled list and one placement routine, so neither ids, order nor position tell them apart.
 * Decoys that find no room are left out.
 */
export function createMatch(scene: Scene, rules: Rules, picks: string[], decoyKinds: string[], seed: number): { world: World; seats: number[] } {
  const [least, most] = rules.mode.players;
  if (picks.length < least || picks.length > most) throw new ContentError([`${rules.mode.id} needs ${least} to ${most} players`]);
  for (const kind of [...picks, ...decoyKinds]) if (!Object.hasOwn(rules.kinds, kind)) throw new ContentError([`unknown furniture "${kind}"`]);

  const world = createWorld(scene, seed);
  const random = world.random.placement!;
  // Every kind that was picked has at least one decoy twin, otherwise it would stand out.
  const needed: Piece[] = [
    ...picks.map((kind, seat) => ({ kind, seat, needed: true })),
    ...[...new Set(picks)].map((kind) => ({ kind, seat: null, needed: true })),
  ];
  for (let total = Math.max(picks.length + Math.round((rules.mode.decoys * floorOf(scene)) / 100), needed.length); total >= needed.length; total--) {
    const list = [...needed];
    while (list.length < total) list.push({ kind: decoyKinds[Math.floor(nextRandom(random) * decoyKinds.length)]!, seat: null, needed: false });
    shuffle(list, random);
    // Large pieces first, while there is room for them. Pieces of one kind keep their shuffled order.
    const floorSpace = ({ kind }: Piece) => rules.kinds[kind]!.width * rules.kinds[kind]!.depth;
    list.sort((a, b) => floorSpace(b) - floorSpace(a));
    const seats = placeAll(world, scene, rules, list, random);
    if (!seats) continue;
    addPeople(world, scene, rules, random);
    if (rules.mode.people.length > 0) prepareWays(world);
    return { world, seats };
  }
  throw new ContentError([`"${scene.id}" has no room for ${picks.length} players`]);
}

/** Returns the body of every seat, or null if something that is needed did not fit. */
function placeAll(world: World, scene: Scene, rules: Rules, list: Piece[], random: RandomState): number[] | null {
  world.bodies = [];
  const seats: number[] = [];
  const used = new Map<string, number>();
  for (const { kind: id, seat, needed } of list) {
    const kind = rules.kinds[id]!;
    let body: Body | null = null;
    for (const space of needed ? SPACES : [ROOMY]) body ??= findPlace(world, scene, kind, world.bodies.length + 1, used, random, space);
    if (!body && needed) return null;
    if (!body) continue;
    if (seat !== null) {
      body.actor = makeActor(kind);
      seats[seat] = body.id;
    }
    world.bodies.push(body);
  }
  return seats;
}

/** People who are in the house from the start. They cannot climb down from furniture, so they start on a floor. */
function addPeople(world: World, whole: Scene, rules: Rules, random: RandomState) {
  const zones = whole.zones.filter((z) => world.storeys.some((floor) => Math.abs(z.top - floor) < 1e-6));
  if (zones.length === 0) return;
  const scene = { ...whole, zones };
  const used = new Map<string, number>();
  for (const { kinds, count, every } of rules.mode.people) {
    const first = Math.floor(nextRandom(random) * kinds.length);
    for (let i = 0; i < Math.max(count, Math.round(floorOf(whole) / every)); i++) {
      const body = findPlace(world, scene, rules.kinds[kinds[(first + i) % kinds.length]!]!, nextBodyId(world), used, random, TIGHT);
      if (!body) continue;
      body.npc = makeNpc(world, body);
      world.bodies.push(body);
    }
  }
}

/** Square metres of all floors. */
export const floorOf = (scene: Scene) =>
  scene.surfaces.filter((s) => scene.storeys.includes(s.top)).reduce((sum, { area: [x0, y0, x1, y1] }) => sum + (x1 - x0) * (y1 - y0), 0);

function shuffle<T>(list: T[], random: RandomState) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(random) * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
}

export function findPlace(
  world: World,
  scene: Pick<Scene, 'zones' | 'clear'>,
  kind: Kind,
  id: number,
  used: Map<string, number>,
  random: RandomState,
  space: number,
): Body | null {
  const sizeOf = ({ area: [x0, y0, x1, y1] }: Zone) => (x1 - x0) * (y1 - y0);
  const whole = scene.zones.reduce((sum, z) => sum + sizeOf(z), 0);
  for (let attempt = 0; attempt < 1000; attempt++) {
    // Every square metre is as likely as any other.
    let left = nextRandom(random) * whole;
    const zone = scene.zones.find((z) => (left -= sizeOf(z)) < 0) ?? scene.zones[0]!;
    const x = toCentimetre(zone.area[0] + nextRandom(random) * (zone.area[2] - zone.area[0]));
    const y = toCentimetre(zone.area[1] + nextRandom(random) * (zone.area[3] - zone.area[1]));
    const facing = rotate(1, 0, (Math.floor(nextRandom(random) * 256) / 256) * 2 * Math.PI);
    const body = makeBody(kind, id, x, y, zone.top, zone.surface, facing, null);
    if ((used.get(zone.id) ?? 0) >= zone.max || !fits(world, scene, body, zone, space)) continue;
    used.set(zone.id, (used.get(zone.id) ?? 0) + 1);
    return body;
  }
  return null;
}

function fits(world: World, scene: Pick<Scene, 'clear'>, body: Body, zone: Zone, space: number) {
  const ex = body.hx * Math.abs(body.ux) + body.hy * Math.abs(body.uy);
  const ey = body.hx * Math.abs(body.uy) + body.hy * Math.abs(body.ux);
  const [x0, y0, x1, y1] = zone.area;
  if (body.x - ex < x0 || body.x + ex > x1 || body.y - ey < y0 || body.y + ey > y1) return false;
  if (scene.clear.some((c) => Math.abs(c.z - body.z) < 0.5 && contact(areaShape(c.area), body))) return false;
  if (world.bodies.some((other) => sameStorey(world, other.z, body.z) && contact({ ...body, r: space }, other))) return false;
  const trial = { ...body };
  separate(trial, world.solids);
  if (Math.abs(trial.x - body.x) + Math.abs(trial.y - body.y) > 1e-9) return false;
  const under = supportAt(body, body.x, body.y, world.solids);
  if (!under || Math.abs(under.top - zone.top) > 1e-6) return false;
  body.support = under.id;
  return true;
}
