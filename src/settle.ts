import { separate, solidsNear, supportAt } from './ground.ts';
import { length } from './math.ts';
import type { Body, World } from './model.ts';
import { isBeneath } from './push.ts';
import { contact } from './shapes.ts';

/** Furthest that somebody who hides is moved, metres. */
const MOST_MOVED = 0.03;
const HAIR = 1e-6;

/** Whole centimetres around a place, the nearest first. */
function centimetresAround(x: number, y: number): [number, number][] {
  const [cx, cy] = [Math.round(x * 100), Math.round(y * 100)];
  const list: [number, number][] = [];
  for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) list.push([(cx + dx) / 100, (cy + dy) / 100]);
  return list.sort((a, b) => length(a[0] - x, a[1] - y) - length(b[0] - x, b[1] - y));
}

/**
 * Leaves somebody who has just hidden at whole centimetres, where decoys stand from the start. Whoever bumps into it is told
 * the own place exactly, and could tell from the rest of a centimetre that it has walked there. It keeps the way it faces.
 */
export function settleAtCentimetre(world: World, body: Body) {
  if (body.fall) return;
  const solids = solidsNear(world, body, 2 * MOST_MOVED);
  const others = world.bodies.filter(
    (o) => o !== body && !isBeneath(body, o) && !isBeneath(o, body) && body.z < o.z + o.height && o.z < body.z + body.height && contact({ ...body, r: 0.1 }, o),
  );
  let makeshift: Body | null = null;
  for (const [x, y] of centimetresAround(body.x, body.y)) {
    const there: Body = { ...body, x, y };
    const tried: Body = { ...there };
    if (separate(tried, solids) > 0 || length(tried.x - x, tried.y - y) > HAIR) continue;
    const ground = supportAt(there, x, y, solids);
    if (!ground || Math.abs(ground.top - body.z) > 1e-3) continue;
    there.support = ground.id;
    if (!others.some((o) => contact(there, o))) return void place(body, there);
    makeshift ??= there;
  }
  if (makeshift) place(body, makeshift);
}

const place = (body: Body, { x, y, support }: Body) => Object.assign(body, { x, y, support });
