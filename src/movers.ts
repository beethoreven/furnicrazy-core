import { clamp } from './math.ts';
import type { Body, Mover, Solid, World } from './model.ts';
import { solidById } from './near.ts';
import { contact, distanceTo, type Placed } from './shapes.ts';

/** How close a body must be to the closed panel to slide it. */
const REACH = 0.8;

export const panelOf = (world: World, mover: Mover): Solid => solidById(world, mover.id);
/** The panel as it is when shut, wherever it is now. */
export const shutPanel = (world: World, mover: Mover): Solid => ({ ...panelOf(world, mover), x: mover.homeX, y: mover.homeY });

export function reachableMover(world: World, body: Body): Mover | null {
  let best: Mover | null = null;
  let nearest = REACH;
  for (const mover of world.movers) {
    const panel = shutPanel(world, mover);
    if (panel.top <= body.z || panel.bottom >= body.z + body.height) continue;
    const d = distanceTo(panel, body.x, body.y) - Math.min(body.hx, body.hy) - body.r;
    if (d < nearest) {
      nearest = d;
      best = mover;
    }
  }
  return best;
}

/** How plainly a direction key has to point along the way of the panel. */
const ALONG = 0.7;
/** A pull goes on where the last one stopped, and turns round at the ends. The direction keys say it outright. */
export function wayOf(mover: Mover, mx: number, my: number, isNew: boolean): boolean {
  const along = (mx * mover.travelX + my * mover.travelY) / Math.hypot(mover.travelX, mover.travelY);
  if (Math.abs(along) >= ALONG) return along > 0;
  if (isNew && mover.open >= 1) return false;
  if (isNew && mover.open <= 0) return true;
  return mover.opening;
}
export const canSlide = (mover: Mover, opening: boolean) => (opening ? mover.open < 1 : mover.open > 0);

/** Whoever leans against the panel, like the one who pulls it, touches it by less than this, and is not in its way. */
const LEANING = 0.01;
/** Slides the panel. Any body in the way stops it. */
export function slide(world: World, mover: Mover, by: number) {
  const panel = panelOf(world, mover);
  const before = mover.open;
  place(mover, panel, clamp(before + by, 0, 1));
  const core = { ...panel, hx: panel.hx - LEANING, hy: panel.hy - LEANING } as Placed;
  const inTheWay = world.bodies.some((b) => b.z < panel.top && b.z + b.height > panel.bottom && contact(b, core));
  if (inTheWay) place(mover, panel, before);
}

/** What is left by adding up many small steps does not count: open is open, and shut is shut. */
const HAIR = 1e-6;
function place(mover: Mover, panel: Solid, to: number) {
  const open = to < HAIR ? 0 : to > 1 - HAIR ? 1 : to;
  mover.open = open;
  panel.x = mover.homeX + mover.travelX * open;
  panel.y = mover.homeY + mover.travelY * open;
}
