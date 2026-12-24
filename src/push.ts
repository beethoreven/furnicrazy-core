import { length } from './math.ts';
import { moveBody, turnBody } from './ground.ts';
import type { Body, World } from './model.ts';
import { contact, extent, meetingPoint, outerRadius } from './shapes.ts';

/** Pushing works when the way of travel is within 60 degrees of straight into the other body; flatter than that slides past. */
const PUSHING_COSINE = 0.5;
/** Two bodies that catch by less than this at a corner slip past each other. Metres. */
const CORNER_SLIP = 0.08;

export interface PushState {
  /** Cannot be pushed at the moment. */
  isAnchored(body: Body): boolean;
  /** Walks under its own power this tick, so it keeps facing where it wants to. */
  isWalking(body: Body): boolean;
  /** How people meet furniture; null for furniture itself. */
  contactOf(body: Body): 'yields' | 'ghost' | null;
}

const sameLevel = (a: Body, b: Body) => a.z < b.z + b.height && b.z < a.z + a.height;
/** Two bodies that are farther apart than this at the beginning of a tick, metres, are not shoved against each other in it. */
const MOST_SHOVED = 1.5;
/** Something can be beneath whatever is taller by this much, metres. */
const HEADROOM = 0.1;
export const fitsBeneath = (low: { height: number }, high: { height: number }) => high.height > low.height + HEADROOM;
/**
 * Whether one of the two goes beneath the other instead of pushing it. That is the same for players' furniture and decoys:
 * otherwise whoever tries would find out which is which.
 */
export const isBeneath = (a: Body, b: Body) => a.low && !b.npc && fitsBeneath(a, b) && sameLevel(a, b);
/** Whether it is there right now, all of it or only in part. */
export const isUnder = (body: Body, cover: Body) => isBeneath(body, cover) && contact(body, cover) !== null;

/**
 * Separates bodies that ran into each other. The place that is pushed goes the way the pusher was travelling. Pushed in
 * the middle, a body goes along whole; pushed at one end, that end goes and the body swings around the other.
 * Only position, travel, mass and shape matter, so a hidden player and a decoy answer a push identically.
 */
export function pushBodies(world: World, state: PushState) {
  const { bodies } = world;
  const radii = bodies.map(outerRadius);
  const near: [a: Body, b: Body, reach: number][] = [];
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i]!;
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j]!;
      const reach = radii[i]! + radii[j]!;
      if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 < (reach + MOST_SHOVED) ** 2) near.push([a, b, reach]);
    }
  }
  let isDone = false;
  for (let round = 0; round < 3 && !isDone; round++) {
    isDone = true;
    for (const [a, b, reach] of near) {
      if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 >= reach * reach || a.fall || b.fall || !sameLevel(a, b)) continue;
      if (state.contactOf(a) === 'ghost' || state.contactOf(b) === 'ghost' || isBeneath(a, b) || isBeneath(b, a)) continue;
      if (pushPair(world, a, b, state)) isDone = false;
    }
  }
}

/** How a push at (px, py) towards (wx, wy) divides between moving the body and turning it. */
function leverage(body: Body, px: number, py: number, wx: number, wy: number, state: PushState) {
  if (state.isAnchored(body)) return { ease: 0, move: 0, turn: 0 };
  const lever = state.isWalking(body) ? 0 : (px - body.x) * wy - (py - body.y) * wx;
  // With half the length as the arm of friction, pushing one end leaves the other where it is.
  const resistance = (Math.max(body.hx, body.hy) + body.r) ** 2;
  const give = 1 + lever ** 2 / resistance;
  return { ease: give / body.mass, move: 1 / give, turn: lever / resistance / give };
}

/** Returns whether the two were in each other's way. */
function pushPair(world: World, a: Body, b: Body, state: PushState): boolean {
  const hit = contact(a, b);
  if (!hit || hit.depth < 1e-6) return false;
  const { nx, ny, depth } = hit;
  // Somebody small is moved aside and moves nothing itself.
  const small = state.contactOf(a) ? a : state.contactOf(b) ? b : null;
  if (small) {
    const way = small === a ? depth : -depth;
    // Whoever is on the way somewhere goes around, to the side that is nearer.
    const other = small === a ? b : a;
    const side = (small.x - other.x) * -ny + (small.y - other.y) * nx < 0 ? -1 : 1;
    const around = small.npc?.path.length ? side * depth : 0;
    moveBody(world, small, nx * way - ny * around, ny * way + nx * around, false);
    return true;
  }
  const relX = a.travelX - b.travelX;
  const relY = a.travelY - b.travelY;
  const speed = length(relX, relY);
  const cosine = speed > 1e-9 ? -(relX * nx + relY * ny) / speed : 0;

  const offset = (a.x - b.x) * -ny + (a.y - b.y) * nx;
  const caught = extent(a, -ny, nx) + extent(b, -ny, nx) - Math.abs(offset);
  if (cosine >= PUSHING_COSINE && caught < CORNER_SLIP) {
    const side = offset < 0 ? -caught : caught;
    const slipper = length(a.travelX, a.travelY) >= length(b.travelX, b.travelY) ? a : b;
    const way = slipper === a ? side : -side;
    moveBody(world, slipper, -ny * way, nx * way, false);
  } else if (cosine >= PUSHING_COSINE) {
    const wayX = relX / speed;
    const wayY = relY / speed;
    const [px, py] = meetingPoint(a, b);
    const forA = leverage(a, px, py, wayX, wayY, state);
    const forB = leverage(b, px, py, wayX, wayY, state);
    if (forA.ease + forB.ease === 0) return true;
    const need = depth / cosine;
    const partB = (need * forB.ease) / (forA.ease + forB.ease);
    const partA = partB - need;
    moveBody(world, b, wayX * partB * forB.move, wayY * partB * forB.move, false);
    turnBody(world, b, partB * forB.turn);
    moveBody(world, a, wayX * partA * forA.move, wayY * partA * forA.move, false);
    turnBody(world, a, partA * forA.turn);
  } else {
    const travelA = length(a.travelX, a.travelY);
    const travelB = length(b.travelX, b.travelY);
    let shareA = speed > 1e-9 ? travelA / (travelA + travelB) : 0.5;
    if (state.isAnchored(a)) shareA = 0;
    else if (state.isAnchored(b)) shareA = 1;
    moveBody(world, a, nx * depth * shareA, ny * depth * shareA, false);
    moveBody(world, b, -nx * depth * (1 - shareA), -ny * depth * (1 - shareA), false);
  }

  // Something behind the pushed body holds it: whoever was travelling gives way.
  const left = contact(a, b);
  if (!left || left.depth < 1e-6) return true;
  const giver = Math.abs(a.travelX) + Math.abs(a.travelY) >= Math.abs(b.travelX) + Math.abs(b.travelY) ? a : b;
  const sign = giver === a ? 1 : -1;
  moveBody(world, giver, left.nx * left.depth * sign, left.ny * left.depth * sign, false);
  return true;
}
