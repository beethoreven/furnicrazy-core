import { separate, solidsNear, supportAt } from './ground.ts';
import { FACING_STEPS, facingToStep, length, stepToFacing } from './math.ts';
import type { Body, World } from './model.ts';
import { isBeneath } from './push.ts';
import { contact } from './shapes.ts';

/** Furthest that somebody who hides is moved, metres: enough to turn beside a wall. */
const MOST_MOVED = 0.3;
const HAIR = 1e-6;
/** The keys give eight directions. A turn of up to half the way to the next one makes all facings equally likely. */
const SPREAD = FACING_STEPS / 8;
/** Without a common factor with `SPREAD`, so that all turns come up one after another. */
const NEXT = 13;

/** Whole centimetres around a place, the nearest first. */
function centimetresAround(x: number, y: number): [number, number][] {
  const [cx, cy] = [Math.round(x * 100), Math.round(y * 100)];
  const list: [number, number][] = [];
  for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) list.push([(cx + dx) / 100, (cy + dy) / 100]);
  return list.sort((a, b) => length(a[0] - x, a[1] - y) - length(b[0] - x, b[1] - y));
}

/**
 * Leaves somebody who has just hidden the way decoys stand from the start: at whole centimetres, and facing anywhere.
 * Whoever walks with keys would otherwise stand out by facing one of eight ways. `luck` is from 0 to 1.
 */
export function settleAskew(world: World, body: Body, luck: number) {
  if (body.fall) return;
  const solids = solidsNear(world, body, 2 * MOST_MOVED);
  const others = world.bodies.filter(
    (o) => o !== body && !isBeneath(body, o) && !isBeneath(o, body) && body.z < o.z + o.height && o.z < body.z + body.height && contact({ ...body, r: 1 }, o),
  );
  const straight = facingToStep(body.ux, body.uy);
  const first = Math.min(SPREAD - 1, Math.floor(luck * SPREAD));
  let makeshift: Body | null = null;
  for (let i = 0; i < SPREAD; i++) {
    const turn = ((first + i * NEXT) % SPREAD) - SPREAD / 2;
    const [ux, uy] = stepToFacing((straight + turn + FACING_STEPS) % FACING_STEPS);
    const turned: Body = { ...body, ux, uy };
    if (separate(turned, solids) > HAIR || length(turned.x - body.x, turned.y - body.y) > MOST_MOVED) continue;
    for (const [x, y] of centimetresAround(turned.x, turned.y)) {
      const there: Body = { ...turned, x, y };
      const tried: Body = { ...there };
      if (separate(tried, solids) > 0 || length(tried.x - x, tried.y - y) > HAIR) continue;
      const ground = supportAt(there, x, y, solids);
      if (!ground || Math.abs(ground.top - body.z) > 1e-3) continue;
      there.support = ground.id;
      if (!others.some((o) => contact(there, o))) return void place(body, there);
      // Rather against another piece than facing one of eight ways.
      makeshift ??= there;
      break;
    }
  }
  if (makeshift) place(body, makeshift);
}

const place = (body: Body, { x, y, ux, uy, support }: Body) => Object.assign(body, { x, y, ux, uy, support });
