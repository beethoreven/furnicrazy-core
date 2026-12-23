import { z } from 'zod';
import { toTicks } from './actions.ts';
import { length, rotate } from './math.ts';
import type { Body, World } from './model.ts';
import { slide } from './movers.ts';
import { effect, victory, type EffectContext } from './rules.ts';
import { contact, distanceTo, type Placed } from './shapes.ts';

const area = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('cone'), range: z.number().positive(), cosine: z.number() }),
  z.strictObject({ kind: z.literal('around'), grow: z.number().nonnegative() }),
  z.strictObject({ kind: z.literal('sweep'), length: z.number().positive(), half: z.number().positive(), from: z.number(), to: z.number() }),
]);
const hitParams = z.strictObject({
  area,
  damage: z.number().nonnegative().default(0),
  /** Impulse away from the attacker; divided by the mass of what is hit. */
  knock: z.number().default(0),
  /** Force towards the attacker, every tick. */
  pull: z.number().default(0),
  /** Seconds before the same body can be hit again; left out means once per action. */
  again: z.number().positive().optional(),
  /** Height difference it still reaches. Without any, two fighters on neighbouring stairs could never touch. */
  reachUp: z.number().default(0.25),
  reachDown: z.number().default(0.25),
  cause: z.string().default('beaten'),
});

function sweptBars({ body, action, progress }: EffectContext, a: { length: number; half: number; from: number; to: number }): Placed[] {
  const share = progress / (action.ticks + 1);
  const turn = (a.to - a.from) * share;
  const count = Math.max(1, Math.ceil((Math.abs(turn) * a.length) / 0.2));
  return Array.from({ length: count }, (_, i) => {
    const [ux, uy] = rotate(action.dx, action.dy, a.from + (a.to - a.from) * (progress - share) + (turn * (i + 1)) / count);
    return { x: body.x + (ux * a.length) / 2, y: body.y + (uy * a.length) / 2, ux, uy, hx: a.length / 2, hy: 0, r: a.half };
  });
}

/** Nothing solid stands between the two. */
function openLine(world: World, a: Body, b: Body) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = length(dx, dy) || 1;
  const line: Placed = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, ux: dx / l, uy: dy / l, hx: l / 2, hy: 0, r: 0.01 };
  const z = Math.max(a.z, b.z) + 0.3;
  return !world.solids.some((s) => s.blocksMove && s.top > z && s.bottom < z && contact(line, s));
}

/** Strikes everything in an area. Decoys are shoved like anybody else but take no damage. */
export const attackHit = effect({
  name: 'attack.hit',
  params: hitParams,
  run(context, p) {
    const { world, body, action } = context;
    const bars = p.area.kind === 'sweep' ? sweptBars(context, p.area) : [];
    for (const target of world.bodies) {
      if (target === body || target.npc || target.z - body.z > p.reachUp || body.z - target.z > p.reachDown) continue;
      const l = length(target.x - body.x, target.y - body.y) || 1;
      const dx = (target.x - body.x) / l;
      const dy = (target.y - body.y) / l;
      if (p.area.kind === 'cone' && (distanceTo(target, body.x, body.y) > p.area.range || dx * action.dx + dy * action.dy < p.area.cosine)) continue;
      if (p.area.kind === 'around' && !contact({ ...body, r: body.r + p.area.grow }, target)) continue;
      if (p.area.kind === 'sweep' && !bars.some((bar) => contact(bar, target))) continue;
      if (!openLine(world, body, target)) continue;

      target.vx -= (dx * p.pull) / target.mass / world.hz;
      target.vy -= (dy * p.pull) / target.mass / world.hz;
      if ((p.damage === 0 && p.knock === 0) || world.tick < (action.hits[target.id] ?? 0)) continue;
      action.hits[target.id] = p.again ? world.tick + toTicks(world, p.again) : Number.MAX_SAFE_INTEGER; // Infinity would not survive JSON
      target.hitTick = world.tick;
      target.vx += (dx * p.knock) / target.mass;
      target.vy += (dy * p.knock) / target.mass;
      if (target.actor && p.damage > 0) world.damage.push({ to: target.id, by: body.id, amount: p.damage, cause: p.cause });
    }
  },
});

export const selfHide = effect({
  name: 'self.hide',
  params: z.strictObject({}),
  run({ body, world }) {
    body.actor!.hidden = true;
    body.actor!.hiddenTick = world.tick;
  },
});

/** Changes how high a ledge the body can get onto, at most until the action ends. `to` left out restores its usual step. */
export const selfStepUp = effect({
  name: 'self.stepUp',
  params: z.strictObject({ to: z.number().nonnegative().optional() }),
  run({ body, rules }, { to }) {
    // Never less than an ordinary step.
    body.stepUp = Math.max(to ?? 0, rules.kinds[body.kind]!.stepUp);
  },
});

export const targetSlide = effect({
  name: 'target.slide',
  params: z.strictObject({ seconds: z.number().positive() }),
  run({ world, action }, { seconds }) {
    const mover = world.movers.find((m) => m.id === action.target);
    if (mover) slide(world, mover, (mover.opening ? 1 : -1) / toTicks(world, seconds));
  },
});

export const lastStanding = victory({
  name: 'last.standing',
  params: z.strictObject({}),
  decide(world) {
    const left = world.bodies.filter((b) => b.actor);
    if (left.length > 1) return null;
    return left.length === 1 ? [left[0]!.id] : (world.out.at(-1) ?? []);
  },
});

export const builtInEffects = [attackHit, selfHide, selfStepUp, targetSlide];
export const builtInVictories = [lastStanding];
