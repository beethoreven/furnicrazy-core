import { strike } from './effects.ts';
import { length } from './math.ts';
import type { Thrown, World } from './model.ts';
import { solidsAround } from './near.ts';
import { contact, covers, type Placed } from './shapes.ts';

/** How far above the floor things fly, metres: over a low table, but not over a counter. */
export const FLIGHT_HEIGHT = 0.4;
/** Longest way before it is looked again what is there. */
const SUBSTEP = 0.1;

/** Lets everything that was thrown do one tick of its way, and takes away what has lain about long enough. */
export function moveThrown(world: World) {
  if (world.thrown.length === 0) return;
  for (const t of world.thrown) if (t.left > 0) fly(world, t);
  world.thrown = world.thrown.filter((t) => t.left > 0 || t.stays-- > 0);
}

function fly(world: World, t: Thrown) {
  const speed = length(t.vx, t.vy);
  const [ux, uy] = [t.vx / speed, t.vy / speed];
  const height = t.z + FLIGHT_HEIGHT;
  let step = Math.min(t.left, speed / world.hz);
  while (step > 1e-9) {
    const far = Math.min(SUBSTEP, step);
    const next: Placed = { x: t.x + ux * far, y: t.y + uy * far, ux, uy, hx: 0, hy: 0, r: t.r };
    if (solidsAround(world, next.x, next.y, next.r).some((s) => s.blocksMove && s.bottom < height && s.top > height && contact(next, s))) return land(world, t);
    [t.x, t.y] = [next.x, next.y];
    t.left -= far;
    step -= far;
    const target = world.bodies.find((b) => b.id !== t.by && !b.npc && b.z - t.z <= t.reachUp && t.z - b.z <= t.reachDown && contact(next, b));
    if (!target) continue;
    strike(world, target, ux, uy, t);
    return land(world, t);
  }
  if (t.left <= 1e-9) land(world, t);
}

/** Comes down on whatever is highest below it. */
function land(world: World, t: Thrown) {
  t.left = 0;
  const below = solidsAround(world, t.x, t.y, 0)
    .filter((s) => s.stand && s.top <= t.z + FLIGHT_HEIGHT && covers(s, t.x, t.y))
    .map((s) => s.top);
  if (below.length > 0) t.z = Math.max(...below);
  else t.stays = 0;
}
