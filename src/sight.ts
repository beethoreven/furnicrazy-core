import type { Body, Kind, Mover, World } from './model.ts';
import { facingToStep, stepToFacing, toCentimetre } from './math.ts';
import { shutPanel } from './movers.ts';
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

/** The part of the line eye -> (x, y) that runs over the blocker, as fractions of its length, or null. */
function overlap(eye: Eye, x: number, y: number, b: Blocker): [number, number] | null {
  const ox = eye.x - b.x;
  const oy = eye.y - b.y;
  const dx = x - eye.x;
  const dy = y - eye.y;
  let from = 0;
  let to = 1;
  for (const [start, slope, half] of [
    [ox * b.ux + oy * b.uy, dx * b.ux + dy * b.uy, b.hx + b.r],
    [-ox * b.uy + oy * b.ux, -dx * b.uy + dy * b.ux, b.hy + b.r],
  ] as const) {
    if (slope === 0) {
      if (Math.abs(start) > half) return null;
      continue;
    }
    const t0 = (-half - start) / slope;
    const t1 = (half - start) / slope;
    from = Math.max(from, Math.min(t0, t1));
    to = Math.min(to, Math.max(t0, t1));
    if (to <= from + EPSILON) return null;
  }
  return [from, to];
}

/** A point at (x, y) can be seen past this blocker only if it is higher than the returned height. */
export function hiddenBelow(eye: Eye, x: number, y: number, b: Blocker): number {
  const part = overlap(eye, x, y, b);
  if (!part) return -Infinity;
  if (b.top < eye.z) return eye.z - (eye.z - b.top) / part[1];
  return part[0] <= EPSILON ? -Infinity : eye.z + (b.top - eye.z) / part[0];
}

const samplePoints = (shape: Placed) => {
  const hx = shape.hx + shape.r - 0.01;
  const hy = shape.hy + shape.r - 0.01;
  const nx = Math.max(1, Math.ceil((2 * hx) / SAMPLE_STEP));
  const ny = Math.max(1, Math.ceil((2 * hy) / SAMPLE_STEP));
  const points: [number, number][] = [[shape.x, shape.y]];
  for (let i = 0; i <= nx; i++) {
    for (let j = 0; j <= ny; j++) {
      const a = -hx + (2 * hx * i) / nx;
      const b = -hy + (2 * hy * j) / ny;
      points.push([shape.x + a * shape.ux - b * shape.uy, shape.y + a * shape.uy + b * shape.ux]);
    }
  }
  return points;
};

/** Seen when any point of the top face is in range and in view. `blockers` should be sorted nearest first. */
export function canSee(eye: Eye, range: number, target: Blocker, blockers: Blocker[]) {
  if (distanceTo(target, eye.x, eye.y) > range) return false;
  let last: Blocker | null = null;
  next: for (const [x, y] of samplePoints(target)) {
    if ((x - eye.x) ** 2 + (y - eye.y) ** 2 > range * range) continue;
    if (last && hiddenBelow(eye, x, y, last) >= target.top - EPSILON) continue;
    for (const b of blockers) {
      if (b.key === target.key) continue;
      if (hiddenBelow(eye, x, y, b) >= target.top - EPSILON) {
        last = b;
        continue next;
      }
    }
    return true;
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

/** Everything that can block this viewer's sight, nearest first. `outlines` are those of all other bodies on the storey. */
export function blockersFor(world: World, rules: Rules, viewer: Body, eye: Eye, outlines: Blocker[]): Blocker[] {
  const range = rules.kinds[viewer.kind]!.sight;
  const blind = blindTarget(world, rules, viewer);
  // Floors keep storeys apart: nothing is seen, or in the way, on any but one's own.
  const storey = storeyOf(world.storeys, viewer.z);
  const onStorey = world.solids.filter((s) => s.blocksSight && s.storey === storey);
  const fixed = onStorey.map((s) => ({ ...(blind?.id === s.id ? shutPanel(world, blind) : s), key: s.id }));
  return [...fixed, ...outlines]
    .map((b) => ({ b, d: distanceTo(b, eye.x, eye.y) }))
    .filter(({ b, d }) => d < range + outerRadius(b))
    .sort((p, q) => p.d - q.d || p.b.x - q.b.x || p.b.y - q.b.y)
    .map(({ b }) => b);
}
