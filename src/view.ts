import { isSafe, toTicks } from './actions.ts';
import { FACING_STEPS, facingToStep, toCentimetre } from './math.ts';
import type { Body, Debris, Thrown, World } from './model.ts';
import { panelOf, shutPanel } from './movers.ts';
import { isBeneath, isUnder } from './push.ts';
import type { Rules } from './rules.ts';
import { covers, isAround } from './shapes.ts';
import { storeyOf } from './storeys.ts';
import { blockersFor, canSee, eyeOf, outlineOf, type Blocker, type Eye } from './sight.ts';
import { FLIGHT_HEIGHT } from './thrown.ts';

/** One piece of furniture as a viewer may know it. Hidden players and decoys fill in exactly the same fields. */
export interface SeenBody {
  /** For the server only. It must be replaced by an id of the viewer's own before anything is sent. */
  key: number;
  kind: string;
  x: number;
  y: number;
  z: number;
  /** 0-255 */
  facing: number;
  /** Seconds since it was last struck by an attack; absent after a moment. */
  struck?: number;
  /** Present only while nothing can hurt it, just after it has been repaired. */
  safe?: true;
  /** Present only while revealed, and always for people, whose action is what they are busy with and for how many seconds. */
  alive?: { since: number; moving: boolean; action?: { id: string; phase: number; progress: number } };
}
export interface View {
  tick: number;
  eye: Eye;
  bodies: SeenBody[];
  /** What was thrown, told like bodies that nobody can bump into. */
  thrown: SeenBody[];
  debris: Debris[];
  movers: { id: string; open: number; opening: boolean }[];
  /** What blocks this viewer's sight and is known to them. Enough to draw what is in view. */
  blockers: Blocker[];
}

const STRUCK_SECONDS = 0.5;
/** An outline differs this much from the body at most, metres. */
const ROUNDING = 0.05;

export function describe(world: World, rules: Rules, body: Body): SeenBody {
  const seen: SeenBody = {
    key: body.id,
    kind: body.kind,
    x: toCentimetre(body.x),
    y: toCentimetre(body.y),
    z: toCentimetre(body.z),
    facing: facingToStep(body.ux, body.uy),
  };
  const struck = (world.tick - body.hitTick) / world.hz;
  if (struck < STRUCK_SECONDS) seen.struck = struck;
  if (body.npc) {
    const { state, since } = body.npc;
    seen.alive = {
      since: world.tick / world.hz,
      moving: body.travelX !== 0 || body.travelY !== 0,
      action: { id: `${body.kind}.${state}`, phase: 0, progress: (world.tick - since) / world.hz },
    };
    return seen;
  }
  const actor = body.actor;
  if (isSafe(world, body)) seen.safe = true;
  if (!actor || actor.hidden) return seen;
  seen.alive = { since: (world.tick - actor.revealedTick) / world.hz, moving: body.travelX !== 0 || body.travelY !== 0 };
  if (actor.action) {
    const { id, phase, ticks } = actor.action;
    seen.alive.action = { id, phase, progress: ticks / toTicks(world, rules.actions[id]!.phases[phase]!.seconds) };
  }
  return seen;
}

/** No body has a number as high as this. */
const THROWN_KEYS = 1e6;
/** Steps of facing that something turns on a metre of its flight. */
const TUMBLES = 45;
export function describeThrown(t: Thrown): SeenBody {
  const done = 1 - t.left / t.far;
  // Comes down towards the end.
  const height = t.left > 0 ? FLIGHT_HEIGHT * Math.min(1, 4 * (1 - done)) : 0;
  const facing = (facingToStep(t.vx, t.vy) + Math.round((t.far - t.left) * TUMBLES)) % FACING_STEPS;
  return { key: THROWN_KEYS + t.id, kind: t.look, x: toCentimetre(t.x), y: toCentimetre(t.y), z: toCentimetre(t.z + height), facing };
}
const outlineOfThrown = (t: Thrown): Blocker => ({
  key: `thrown:${t.id}`,
  x: t.x,
  y: t.y,
  ux: 1,
  uy: 0,
  hx: 0,
  hy: 0,
  r: t.r,
  top: t.z + (t.left > 0 ? FLIGHT_HEIGHT : 0) + 0.1,
});

/** Whether all of `body` lies beneath `cover`, so that from above there is nothing of it to be seen. */
export function isCovered(body: Body, cover: Body) {
  if (!isBeneath(body, cover)) return false;
  const [hx, hy] = [body.hx + body.r, body.hy + body.r];
  return [[hx, hy], [hx, -hy], [-hx, hy], [-hx, -hy]].every(([a, b]) => covers(cover, body.x + a! * body.ux - b! * body.uy, body.y + a! * body.uy + b! * body.ux)); // prettier-ignore
}

/** The order things are listed in depends only on what can be seen of them, never on who controls them. */
const byLooks = (a: SeenBody, b: SeenBody) => (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : a.x - b.x || a.y - b.y || a.z - b.z || a.facing - b.facing);

/** Everything one player may know. What is not in here must not reach that player in any form. */
export function viewOf(world: World, rules: Rules, viewer: Body): View {
  const range = rules.kinds[viewer.kind]!.sight;
  const eye = eyeOf(viewer, rules.kinds[viewer.kind]!);
  const storey = storeyOf(world.storeys, viewer.z);
  const here = (z: number) => storeyOf(world.storeys, z) === storey;
  const others = world.bodies
    // Nobody notices who is right beneath them.
    .filter((b) => b !== viewer && here(b.z) && isAround(b, eye.x, eye.y, range + ROUNDING) && !isCovered(b, viewer))
    .map((body) => ({ body, outline: outlineOf(body) }));
  // Whoever is beneath something looks out from under it.
  const inTheWay = others.filter(({ body }) => !isUnder(viewer, body)).map((o) => o.outline);
  const blockers = blockersFor(world, rules, viewer, eye, inTheWay);
  const visible = others.filter((o) => canSee(eye, range, o.outline, blockers));
  const known = new Set(visible.map((o) => o.outline.key));
  return {
    tick: world.tick,
    eye,
    bodies: visible.map((o) => describe(world, rules, o.body)).sort(byLooks),
    thrown: world.thrown
      .filter((t) => here(t.z) && canSee(eye, range, outlineOfThrown(t), blockers))
      .map(describeThrown)
      .sort(byLooks),
    debris: world.debris.filter((d) => here(d.z) && canSee(eye, range, { ...d, key: `debris:${d.id}`, hx: 0.2, hy: 0.2, r: 0, top: d.z + 0.1 }, blockers)),
    movers: world.movers
      .filter((m) => panelOf(world, m).storey === storey && canSee(eye, range, { ...shutPanel(world, m), key: m.id }, blockers))
      .map(({ id, open, opening }) => ({ id, open, opening })),
    blockers: blockers.filter((b) => !b.key.startsWith('body:') || known.has(b.key)),
  };
}

/** Everything in the house as somebody sees it who is out: from above, but still without knowing who is who. */
export function wholeView(world: World, rules: Rules): Pick<View, 'bodies' | 'thrown'> {
  const open = world.bodies.filter((b) => !world.bodies.some((cover) => cover !== b && isCovered(b, cover)));
  return { bodies: open.map((b) => describe(world, rules, b)), thrown: world.thrown.map(describeThrown) };
}
