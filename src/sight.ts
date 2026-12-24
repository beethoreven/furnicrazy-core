import type { Body, Kind, Mover, Solid, World } from './model.ts';
import { facingToStep, stepToFacing, toCentimetre } from './math.ts';
import { shutPanel } from './movers.ts';
import { solidsAround } from './near.ts';
import type { Rules } from './rules.ts';
import { storeyOf } from './storeys.ts';
import { distanceTo, outerRadius, type Placed } from './shapes.ts';

/** Anything that blocks sight counts as solid from the floor up to `top`. */
export interface Blocker extends Placed {
  key: string;
  top: number;
}
export interface Eye {
  x: number;
  y: number;
  z: number;
}

const EPSILON = 1e-6;
/** Distance between the points of a top face that are tested. */
const SAMPLE_STEP = 0.15;

/** A point at (x, y) can be seen past this blocker only if it is higher than the returned height. */
export function hiddenBelow(eye: Eye, x: number, y: number, b: Blocker): number {
  const ox = eye.x - b.x;
  const oy = eye.y - b.y;
  const dx = x - eye.x;
  const dy = y - eye.y;
  // The part of the line from the eye to the point that runs over the blocker, as fractions of its length.
  let from = 0;
  let to = 1;
  for (let axis = 0; axis < 2; axis++) {
    const start = axis === 0 ? ox * b.ux + oy * b.uy : -ox * b.uy + oy * b.ux;
    const slope = axis === 0 ? dx * b.ux + dy * b.uy : -dx * b.uy + dy * b.ux;
    const half = (axis === 0 ? b.hx : b.hy) + b.r;
    if (slope === 0) {
      if (Math.abs(start) > half) return -Infinity;
      continue;
    }
    const t0 = (-half - start) / slope;
    const t1 = (half - start) / slope;
    from = Math.max(from, Math.min(t0, t1));
    to = Math.min(to, Math.max(t0, t1));
    if (to <= from + EPSILON) return -Infinity;
  }
  if (b.top < eye.z) return eye.z - (eye.z - b.top) / to;
  return from <= EPSILON ? -Infinity : eye.z + (b.top - eye.z) / from;
}

/** What could hide any part of the target: not the target itself, not too low for it, and somewhere between it and the eye. */
function between(eye: Eye, target: Blocker, blockers: Blocker[]) {
  const reach = outerRadius(target);
  const x = (Math.min(eye.x, target.x - reach) + Math.max(eye.x, target.x + reach)) / 2;
  const y = (Math.min(eye.y, target.y - reach) + Math.max(eye.y, target.y + reach)) / 2;
  const halfX = Math.max(eye.x, target.x + reach) - x;
  const halfY = Math.max(eye.y, target.y + reach) - y;
  return blockers.filter((b) => {
    if (b.key === target.key || (b.top < eye.z && b.top < target.top - EPSILON)) return false;
    const [along, across] = [b.hx + b.r, b.hy + b.r];
    return (
      Math.abs(b.x - x) <= halfX + along * Math.abs(b.ux) + across * Math.abs(b.uy) &&
      Math.abs(b.y - y) <= halfY + along * Math.abs(b.uy) + across * Math.abs(b.ux)
    );
  });
}

/** Seen when any point of the top face is in range and in view. Quickest when `blockers` are sorted nearest first. */
export function canSee(eye: Eye, range: number, target: Blocker, blockers: Blocker[]) {
  if (distanceTo(target, eye.x, eye.y) > range) return false;
  const able = between(eye, target, blockers);
  let last: Blocker | undefined;
  const isInView = (x: number, y: number) => {
    if ((x - eye.x) ** 2 + (y - eye.y) ** 2 > range * range) return false;
    const hides = (b: Blocker) => hiddenBelow(eye, x, y, b) >= target.top - EPSILON;
    // What hid the last point most often hides the next one too.
    if (last && hides(last)) return false;
    last = able.find(hides);
    return !last;
  };
  if (isInView(target.x, target.y)) return true;
  const hx = target.hx + target.r - 0.01;
  const hy = target.hy + target.r - 0.01;
  const nx = Math.max(1, Math.ceil((2 * hx) / SAMPLE_STEP));
  const ny = Math.max(1, Math.ceil((2 * hy) / SAMPLE_STEP));
  for (let i = 0; i <= nx; i++) {
    for (let j = 0; j <= ny; j++) {
      const a = -hx + (2 * hx * i) / nx;
      const b = -hy + (2 * hy * j) / ny;
      if (isInView(target.x + a * target.ux - b * target.uy, target.y + a * target.uy + b * target.ux)) return true;
    }
  }
  return false;
}

export const bodyKey = (id: number) => `body:${id}`;

/** A body as others may know it: at the precision that is sent, so both ends judge sight from the same numbers. */
export function outlineOf(body: Body): Blocker {
  const [ux, uy] = stepToFacing(facingToStep(body.ux, body.uy));
  return {
    key: bodyKey(body.id),
    x: toCentimetre(body.x),
    y: toCentimetre(body.y),
    ux,
    uy,
    hx: body.hx,
    hy: body.hy,
    r: body.r,
    top: toCentimetre(body.z + body.height),
  };
}

export function eyeOf(body: Body, kind: Kind): Eye {
  return { x: toCentimetre(body.x), y: toCentimetre(body.y), z: toCentimetre(body.z) + kind.eye };
}

/** The thing a viewer is sliding right now and cannot see past until done, if its action says so. */
function blindTarget(world: World, rules: Rules, viewer: Body): Mover | null {
  const running = viewer.actor?.action;
  if (!running || !rules.actions[running.id]!.blindToTarget) return null;
  return world.movers.find((m) => m.id === running.target) ?? null;
}

const known = new WeakMap<Solid, Blocker>();
/** The same one every time, except for what has been slid since. */
function blockerOf(solid: Solid): Blocker {
  let blocker = known.get(solid);
  if (!blocker || blocker.x !== solid.x || blocker.y !== solid.y) known.set(solid, (blocker = { ...solid, key: solid.id }));
  return blocker;
}

/** Everything that can block this viewer's sight, nearest first. `outlines` are those of the other bodies on the storey that are close enough. */
export function blockersFor(world: World, rules: Rules, viewer: Body, eye: Eye, outlines: Blocker[]): Blocker[] {
  const range = rules.kinds[viewer.kind]!.sight;
  const blind = blindTarget(world, rules, viewer);
  // Floors keep storeys apart: nothing is seen, or in the way, on any but one's own.
  const storey = storeyOf(world.storeys, viewer.z);
  const near: { b: Blocker; d: number }[] = [];
  // Whatever is farther away than anything that can be seen hides nothing.
  for (const s of solidsAround(world, eye.x, eye.y, range)) {
    if (!s.blocksSight || s.storey !== storey) continue;
    const solid = blind?.id === s.id ? shutPanel(world, blind) : s;
    const d = distanceTo(solid, eye.x, eye.y);
    if (d <= range) near.push({ b: solid === s ? blockerOf(s) : { ...solid, key: s.id }, d });
  }
  for (const b of outlines) near.push({ b, d: distanceTo(b, eye.x, eye.y) });
  return near.sort((p, q) => p.d - q.d || p.b.x - q.b.x || p.b.y - q.b.y).map(({ b }) => b);
}
