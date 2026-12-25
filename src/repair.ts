import { toTicks } from './actions.ts';
import type { Effort } from './ground.ts';
import { findPlace, makeActor, makeBody } from './match.ts';
import type { Body, World } from './model.ts';
import type { Rules } from './rules.ts';

/** Free space around it, metres. With as much as at the start, a full house would have no place but the one it has just left. */
const SPACES = [0.3, 0.12];
/** How much may be compared in one tick in search of places, for all who are due together. */
const MOST_WORK = 20_000;

/** Takes something broken away to be repaired, if the mode has that. */
export function sendToRepair(world: World, rules: Rules, body: Body) {
  const { repair } = rules.mode;
  if (repair) world.repairs.push({ body: { ...body, z: body.fall?.toZ ?? body.z, fall: null }, back: world.tick + toTicks(world, repair.after) });
}

/** Puts whatever is repaired somewhere in the house. It keeps its number, and with that its points. */
export function bringBack(world: World, rules: Rules, effort: Effort = { left: MOST_WORK }) {
  const due = world.repairs.filter((r) => r.back <= world.tick);
  for (const repair of due) {
    const kind = rules.kinds[repair.body.kind]!;
    let body: Body | null = null;
    for (const space of SPACES) body ??= findPlace(world, world, kind, repair.body.id, new Map(), world.random.play!, space, effort);
    // Where there is no room at the moment, there will be some soon.
    if (!body) continue;
    const { x, y, z, support, ux, uy } = body;
    const actor = { ...makeActor(kind), hidden: false, revealedTick: world.tick, safeUntil: world.tick + toTicks(world, rules.mode.repair!.safe) };
    world.bodies.push(makeBody(kind, body.id, x, y, z, support, [ux, uy], actor));
    world.repairs = world.repairs.filter((r) => r !== repair);
    // Whoever was after it before has lost it.
    for (const { npc } of world.bodies) if (npc?.target === body.id) npc.target = null;
    for (const s of world.summons) if (s.target === body.id) s.target = 0;
  }
}

/** Takes a player out for good, wherever their furniture is. */
export function takeOut(world: World, id: number) {
  world.repairs = world.repairs.filter((r) => r.body.id !== id);
  if (world.bodies.some((b) => b.id === id)) world.damage.push({ to: id, by: 0, amount: Number.MAX_SAFE_INTEGER, cause: LEFT });
}
/** Cause of damage to somebody who is not coming back. */
export const LEFT = 'left';
