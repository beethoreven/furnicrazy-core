import { z } from 'zod';
import { toTicks } from './actions.ts';
import { length, rotate } from './math.ts';
import type { Body, World } from './model.ts';
import { slide } from './movers.ts';
import { solidsAround } from './near.ts';
import { isUnder } from './push.ts';
import { effect, ending, type EffectContext } from './rules.ts';
import { settleAskew } from './settle.ts';
import { contact, distanceTo, type Placed } from './shapes.ts';

const area = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('cone'), range: z.number().positive(), cosine: z.number() }),
  z.strictObject({ kind: z.literal('around'), grow: z.number().nonnegative() }),
  z.strictObject({ kind: z.literal('sweep'), length: z.number().positive(), half: z.number().positive(), from: z.number(), to: z.number() }),
  /** A bar that comes out of the front until it is `reach` long, over the length of the phase. */
  z.strictObject({ kind: z.literal('thrust'), reach: z.number().positive(), half: z.number().positive() }),
]);
export type Area = z.infer<typeof area>;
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

/** The bar of a thrust as far as it is out, from the middle of the body on so that nothing right in front is missed. */
function thrustBar({ body, action, progress }: EffectContext, { reach, half }: { reach: number; half: number }): Placed {
  const long = body.hx + reach * progress;
  return { x: body.x + (action.dx * long) / 2, y: body.y + (action.dy * long) / 2, ux: action.dx, uy: action.dy, hx: long / 2, hy: half, r: 0 };
}

export interface Blow {
  by: number;
  damage: number;
  knock: number;
  cause: string;
  /** Tick in which the attack was started; left out for what flies on by itself. */
  began?: number;
}
/** What a hit does to `target`, coming from the direction (dx, dy). Decoys are shoved like anybody else but take no damage. */
export function strike(world: World, target: Body, dx: number, dy: number, { by, damage, knock, cause, began }: Blow) {
  target.hitTick = world.tick;
  target.vx += (dx * knock) / target.mass;
  target.vy += (dy * knock) / target.mass;
  if (target.actor && damage > 0) world.damage.push({ to: target.id, by, amount: damage, cause, began });
}

/** Nothing solid stands between the two. */
function openLine(world: World, a: Body, b: Body) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = length(dx, dy) || 1;
  const line: Placed = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, ux: dx / l, uy: dy / l, hx: l / 2, hy: 0, r: 0.01 };
  const z = Math.max(a.z, b.z) + 0.3;
  return !solidsAround(world, line.x, line.y, line.hx + line.r).some((s) => s.blocksMove && s.top > z && s.bottom < z && contact(line, s));
}

/** Strikes everything in an area. */
export const attackHit = effect({
  name: 'attack.hit',
  params: hitParams,
  run(context, p) {
    const { world, body, action } = context;
    const bars = p.area.kind === 'sweep' ? sweptBars(context, p.area) : p.area.kind === 'thrust' ? [thrustBar(context, p.area)] : [];
    for (const target of world.bodies) {
      if (target === body || target.npc || target.z - body.z > p.reachUp || body.z - target.z > p.reachDown) continue;
      const l = length(target.x - body.x, target.y - body.y) || 1;
      const dx = (target.x - body.x) / l;
      const dy = (target.y - body.y) / l;
      if (p.area.kind === 'cone' && (distanceTo(target, body.x, body.y) > p.area.range || dx * action.dx + dy * action.dy < p.area.cosine)) continue;
      if (p.area.kind === 'around' && !contact({ ...body, r: body.r + p.area.grow }, target)) continue;
      if ((p.area.kind === 'sweep' || p.area.kind === 'thrust') && !bars.some((bar) => contact(bar, target))) continue;
      if (!openLine(world, body, target)) continue;

      target.vx -= (dx * p.pull) / target.mass / world.hz;
      target.vy -= (dy * p.pull) / target.mass / world.hz;
      if ((p.damage === 0 && p.knock === 0) || world.tick < (action.hits[target.id] ?? 0)) continue;
      action.hits[target.id] = p.again ? world.tick + toTicks(world, p.again) : Number.MAX_SAFE_INTEGER; // Infinity would not survive JSON
      strike(world, target, dx, dy, { ...p, by: body.id, began: action.began });
    }
  },
});

const throwParams = z.strictObject({
  /** What is thrown, one after another and then from the beginning. */
  looks: z.array(z.string()).nonempty(),
  count: z.number().int().positive(),
  /** Metres that each one flies, and how fast. */
  far: z.number().positive(),
  speed: z.number().positive(),
  /** Radians between the outermost two. */
  spread: z.number().nonnegative(),
  /** Half the width of one, metres. */
  size: z.number().positive(),
  /** Seconds for which they lie on the floor. */
  stays: z.number().nonnegative(),
  damage: z.number().nonnegative().default(0),
  knock: z.number().default(0),
  reachUp: z.number().default(0.25),
  reachDown: z.number().default(0.25),
  cause: z.string().default('beaten'),
});
export type ThrowParams = z.infer<typeof throwParams>;

/** Directions of all that are thrown, in radians to the side of straight ahead: the middle first, then farther and farther out. */
export const directionsOf = ({ count, spread }: { count: number; spread: number }) =>
  Array.from({ length: count }, (_, i) => (count < 2 ? 0 : i / (count - 1) - 0.5) * spread).sort((a, b) => Math.abs(a) - Math.abs(b) || b - a);

/** Throws things one after another over the length of the phase. From then on they fly by themselves. */
export const attackThrow = effect({
  name: 'attack.throw',
  params: throwParams,
  run({ world, body, action, progress }, p) {
    const share = progress / (action.ticks + 1);
    const thrownBy = (at: number) => Math.min(p.count, Math.ceil(at * p.count - 1e-9));
    const directions = directionsOf(p);
    for (let i = thrownBy(progress - share); i < thrownBy(progress); i++) {
      const [ux, uy] = rotate(action.dx, action.dy, directions[i]!);
      const id = 1 + Math.max(0, ...world.thrown.map((t) => t.id));
      const { size, far, damage, knock, reachUp, reachDown, cause } = p;
      world.thrown.push({
        id,
        look: p.looks[i % p.looks.length]!,
        by: body.id,
        x: body.x + action.dx * body.hx,
        y: body.y + action.dy * body.hx,
        z: body.z,
        vx: ux * p.speed,
        vy: uy * p.speed,
        r: size,
        left: far,
        far,
        stays: toTicks(world, p.stays),
        damage,
        knock,
        reachUp,
        reachDown,
        cause,
      });
    }
  },
});

/** Whoever is beneath something now stays there, hidden. Anybody else goes on as they are. */
export const selfSettle = effect({
  name: 'self.settle',
  params: z.strictObject({}),
  run(context) {
    const { world, body } = context;
    if (world.bodies.some((b) => b !== body && isUnder(body, b))) selfHide.run(context, {});
  },
});

export const selfHide = effect({
  name: 'self.hide',
  params: z.strictObject({}),
  run({ body, world, action }) {
    settleAskew(world, body, action.luck);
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
  params: z.strictObject({}),
  run({ world, rules, body, action }) {
    const mover = world.movers.find((m) => m.id === action.target);
    if (mover) slide(world, mover, (mover.opening ? 1 : -1) / toTicks(world, rules.kinds[body.kind]!.doorSeconds));
  },
});

/** There is nobody left to break. */
export const lastStanding = ending({
  name: 'last.standing',
  params: z.strictObject({}),
  isOver: (world) => world.bodies.filter((b) => b.actor).length + world.repairs.length <= 1,
});

export const builtInEffects = [attackHit, attackThrow, selfHide, selfSettle, selfStepUp, targetSlide];
export const builtInEndings = [lastStanding];
