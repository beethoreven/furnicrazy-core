import { length, rotate } from './math.ts';
import type { Body, Solid, World } from './model.ts';
import { contact, covers, nearestInside, outerRadius } from './shapes.ts';

const TOLERANCE = 1e-3;
/** Longest move before collisions are checked again. */
const SUBSTEP = 0.1;
const GRAVITY = 9.8;
/** Above this, a body could pass through another between two ticks. */
export const TOP_SPEED = 10;

function solidsNear(world: World, body: Body, reach: number) {
  const radius = outerRadius(body) + reach;
  return world.solids.filter((s) => {
    const dx = s.x - body.x;
    const dy = s.y - body.y;
    const limit = radius + outerRadius(s);
    return s.blocksMove && dx * dx + dy * dy < limit * limit;
  });
}

/** A surface whose underside is higher than this above the feet is a ceiling, however high somebody can step. */
const CEILING = 0.1;
const isCeiling = (solid: Solid, z: number) => solid.bottom > z + CEILING;

/** The highest surface under (x, y) that the body can be on without rising more than one step. */
export function supportAt(body: Body, x: number, y: number, solids: Solid[]) {
  let best: Solid | null = null;
  for (const s of solids) {
    if (!s.stand || isCeiling(s, body.z) || s.top > body.z + body.stepUp + TOLERANCE) continue;
    if ((!best || s.top > best.top) && covers(s, x, y)) best = s;
  }
  return best;
}

/** Whether the ground rises to `top` at (x, y) without any single rise above one step. Lets long furniture lie across a stair. */
function risesInSteps(body: Body, x: number, y: number, top: number, solids: Solid[]) {
  const count = Math.max(1, Math.ceil(length(x - body.x, y - body.y) / 0.04));
  let z = body.z;
  for (let i = 1; i <= count; i++) {
    const px = body.x + ((x - body.x) * i) / count;
    const py = body.y + ((y - body.y) * i) / count;
    let ground = -Infinity;
    for (const s of solids) {
      if (s.top <= ground || s.bottom >= z + body.height || !covers(s, px, py)) continue;
      if ((!s.stand && s.top > z + TOLERANCE) || isCeiling(s, z)) return false;
      ground = s.top;
    }
    if (ground > z + body.stepUp + TOLERANCE) return false;
    z = ground;
  }
  return z >= top - TOLERANCE;
}

function blocks(body: Body, solid: Solid, solids: Solid[]) {
  if (solid.bottom >= body.z + body.height - TOLERANCE) return false;
  if (solid.top <= body.z + (solid.stand ? body.stepUp : 0) + TOLERANCE && !isCeiling(solid, body.z)) return false;
  if (!solid.stand) return true;
  const p = nearestInside(solid, body.x, body.y);
  return !risesInSteps(body, p.x, p.y, solid.top, solids);
}

/** Moves the body out of every solid. Returns how deep it is still stuck. */
export function separate(body: Body, solids: Solid[]) {
  let worst = 0;
  for (let round = 0; round < 4; round++) {
    worst = 0;
    for (const s of solids) {
      const hit = contact(body, s);
      if (!hit || !blocks(body, s, solids)) continue;
      body.x += hit.nx * hit.depth;
      body.y += hit.ny * hit.depth;
      worst = Math.max(worst, hit.depth);
    }
    if (worst < 1e-4) return 0;
  }
  return worst;
}

/** Whether nothing overhead is in the way of the body at another height. */
function fitsAt(body: Body, z: number, solids: Solid[]) {
  const raised: Body = { ...body, z };
  return separate(raised, solids) <= 0.01 && length(raised.x - body.x, raised.y - body.y) <= 0.01;
}

function startFall(world: World, body: Body, solids: Solid[], ground: Solid) {
  const landing: Body = { ...body, z: ground.top, support: ground.id };
  let stuck = 1;
  for (let i = 0; i < 4 && stuck > 0; i++) stuck = separate(landing, solids);
  const under = supportAt(landing, landing.x, landing.y, solids);
  const shifted = length(landing.x - body.x, landing.y - body.y);
  if (stuck > 0 || !under || Math.abs(under.top - ground.top) > TOLERANCE || shifted > 2 * outerRadius(body)) return false;
  body.fall = {
    fromX: body.x,
    fromY: body.y,
    fromZ: body.z,
    toX: landing.x,
    toY: landing.y,
    toZ: under.top,
    ticks: 0,
    total: Math.max(1, Math.ceil(Math.sqrt((2 * (body.z - under.top)) / GRAVITY) * world.hz)),
    support: under.id,
  };
  return true;
}

/**
 * The only way a body changes place: walking, dashing, being knocked, pulled or pushed.
 * `climb` is false for anything the body does not do itself; nothing is shoved up a stair.
 * An edge without room to land below acts as a rail.
 */
export function moveBody(world: World, body: Body, dx: number, dy: number, climb: boolean) {
  const distance = length(dx, dy);
  if (distance === 0) return;
  const count = Math.ceil(distance / SUBSTEP);
  const solids = solidsNear(world, body, distance + 0.5);
  const startX = body.x;
  const startY = body.y;
  for (let i = 0; i < count && !body.fall; i++) {
    const x = body.x;
    const y = body.y;
    body.x += dx / count;
    body.y += dy / count;
    const ground = separate(body, solids) > 0.01 ? null : supportAt(body, body.x, body.y, solids);
    if (ground && ground.top > body.z + TOLERANCE && !(climb && fitsAt(body, ground.top, solids))) {
      body.x = x;
      body.y = y;
      break;
    }
    if (ground && body.z - ground.top <= body.stepUp + TOLERANCE) {
      body.z = ground.top;
      body.support = ground.id;
    } else if (!ground || !startFall(world, body, solids, ground)) {
      body.x = x;
      body.y = y;
      break;
    }
  }
  body.travelX += body.x - startX;
  body.travelY += body.y - startY;
}

/** Returns the height fallen on the tick it lands, otherwise null. */
export function continueFall(body: Body): number | null {
  const fall = body.fall!;
  const k = ++fall.ticks / fall.total;
  body.x = fall.fromX + (fall.toX - fall.fromX) * k;
  body.y = fall.fromY + (fall.toY - fall.fromY) * k;
  body.z = fall.fromZ + (fall.toZ - fall.fromZ) * k * k;
  if (fall.ticks < fall.total) return null;
  body.z = fall.toZ;
  body.support = fall.support;
  body.fall = null;
  return fall.fromZ - fall.toZ;
}

/** Walking (wx, wy) plus whatever velocity knocks have left. Clients run this too, to show their own furniture without delay. */
export function moveUnderOwnPower(world: World, body: Body, wx: number, wy: number) {
  const dt = 1 / world.hz;
  const wish = length(wx, wy);
  if (wish > 1e-6) turnToward(world, body, wx / wish, wy / wish, body.turn * dt);
  const knock = length(body.vx, body.vy);
  if (knock > TOP_SPEED) {
    body.vx *= TOP_SPEED / knock;
    body.vy *= TOP_SPEED / knock;
  }
  let mx = wx + body.vx;
  let my = wy + body.vy;
  const total = length(mx, my);
  if (total > TOP_SPEED) {
    mx *= TOP_SPEED / total;
    my *= TOP_SPEED / total;
  }
  moveBody(world, body, mx * dt, my * dt, wish > 1e-6);
  const keep = 1 - Math.min(1, 6 * dt);
  body.vx *= keep;
  body.vy *= keep;
  if (length(body.vx, body.vy) < 0.05) body.vx = body.vy = 0;
}

function turnToward(world: World, body: Body, tx: number, ty: number, most: number) {
  const side = body.ux * ty - body.uy * tx < 0 ? -1 : 1;
  const [nx, ny] = rotate(body.ux, body.uy, side * most);
  const reached = body.ux * nx + body.uy * ny <= body.ux * tx + body.uy * ty;
  if (reached) face(world, body, tx, ty);
  else face(world, body, nx, ny);
}

/** Turns the body where it stands, by `angle` radians. */
export function turnBody(world: World, body: Body, angle: number) {
  if (Math.abs(angle) < 1e-9) return;
  face(world, body, ...rotate(body.ux, body.uy, angle));
}

/** Without room to turn, nothing happens. */
function face(world: World, body: Body, fx: number, fy: number) {
  const { x, y, ux, uy } = body;
  body.ux = fx;
  body.uy = fy;
  const solids = solidsNear(world, body, 0.5);
  const stuck = separate(body, solids) > 0.01;
  const moved = length(body.x - x, body.y - y);
  if (!stuck && moved < TOLERANCE) return;
  // Next to a wall a turn moves the body a little; never further than its corners stand out, and never off what it stands on.
  const ground = supportAt(body, body.x, body.y, solids);
  const fits = !stuck && moved <= outerRadius(body) - Math.min(body.hx, body.hy) && ground && Math.abs(ground.top - body.z) <= TOLERANCE;
  if (!fits) Object.assign(body, { x, y, ux, uy });
}
