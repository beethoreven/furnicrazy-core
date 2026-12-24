import { toTicks } from './actions.ts';
import { facingToStep, toCentimetre } from './math.ts';
import type { Body, Debris, World } from './model.ts';
import { panelOf, shutPanel } from './movers.ts';
import type { Rules } from './rules.ts';
import { isAround } from './shapes.ts';
import { storeyOf } from './storeys.ts';
import { blockersFor, canSee, eyeOf, outlineOf, type Blocker, type Eye } from './sight.ts';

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
  /** Present only while revealed, and always for people, whose action is what they are busy with and for how many seconds. */
  alive?: { since: number; moving: boolean; action?: { id: string; phase: number; progress: number } };
}
export interface View {
  tick: number;
  eye: Eye;
  bodies: SeenBody[];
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
  if (!actor || actor.hidden) return seen;
  seen.alive = { since: (world.tick - actor.revealedTick) / world.hz, moving: body.travelX !== 0 || body.travelY !== 0 };
  if (actor.action) {
    const { id, phase, ticks } = actor.action;
    seen.alive.action = { id, phase, progress: ticks / toTicks(world, rules.actions[id]!.phases[phase]!.seconds) };
  }
  return seen;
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
    .filter((b) => b !== viewer && here(b.z) && isAround(b, eye.x, eye.y, range + ROUNDING))
    .map((body) => ({ body, outline: outlineOf(body) }));
  const blockers = blockersFor(
    world,
    rules,
    viewer,
    eye,
    others.map((o) => o.outline),
  );
  const visible = others.filter((o) => canSee(eye, range, o.outline, blockers));
  const known = new Set(visible.map((o) => o.outline.key));
  return {
    tick: world.tick,
    eye,
    bodies: visible.map((o) => describe(world, rules, o.body)).sort(byLooks),
    debris: world.debris.filter((d) => here(d.z) && canSee(eye, range, { ...d, key: `debris:${d.id}`, hx: 0.2, hy: 0.2, r: 0, top: d.z + 0.1 }, blockers)),
    movers: world.movers
      .filter((m) => panelOf(world, m).storey === storey && canSee(eye, range, { ...shutPanel(world, m), key: m.id }, blockers))
      .map(({ id, open, opening }) => ({ id, open, opening })),
    blockers: blockers.filter((b) => !b.key.startsWith('body:') || known.has(b.key)),
  };
}
