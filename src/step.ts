import { advanceAction, currentPhase, forceAction, interrupt, isSafe, letGo, reveal, startAction, toTicks } from './actions.ts';
import { continueFall, moveUnderOwnPower } from './ground.ts';
import { clamp, length } from './math.ts';
import type { Body, Damage, Intent, World } from './model.ts';
import { canSlide, reachableMover, wayOf } from './movers.ts';
import { isUnder, pushBodies } from './push.ts';
import { makeBody } from './match.ts';
import { admitPeople, movePeople, noticeTouches } from './people.ts';
import { bringBack, LEFT, sendToRepair } from './repair.ts';
import type { Rules } from './rules.ts';
import { contact } from './shapes.ts';
import { moveThrown } from './thrown.ts';

/** A hidden body must get at least this share of the way it asked for; otherwise the key press is ignored altogether. */
const REAL_MOVE = 0.25;

/** Advances the match by one tick. `intents` is keyed by body id. */
export function step(world: World, rules: Rules, intents: ReadonlyMap<number, Intent>) {
  world.events = [];
  if (world.over) return;
  world.tick++;
  for (const body of world.bodies) {
    body.travelX = body.travelY = 0;
    if (!body.actor) continue;
    act(world, rules, body, intents.get(body.id));
    body.low = staysLow(world, rules, body);
  }
  movePeople(world, rules);
  const walking = new Set<Body>();
  for (const body of world.bodies) if (move(world, rules, body, intents.get(body.id))) walking.add(body);
  pushBodies(world, {
    isAnchored: (body) => currentPhase(rules, body)?.anchored === true,
    isWalking: (body) => walking.has(body),
    contactOf(body) {
      const npc = rules.kinds[body.kind]?.npc;
      return npc ? (npc.hurries?.includes(body.npc?.state ?? '') ? 'ghost' : npc.contact) : null;
    },
  });
  noticeTouches(world, rules);
  admitPeople(world, rules, (kind, id, x, y, z) => makeBody(rules.kinds[kind]!, id, x, y, z, '', [1, 0], null));
  moveThrown(world);
  settleDamage(world, rules);
  if (world.repairs.length > 0) bringBack(world, rules);
  const { use, with: params } = rules.mode.ending;
  world.over = timeIsUp(world, rules) || rules.endings[use]!.isOver(world, params);
}

const timeIsUp = (world: World, { mode }: Rules) => mode.seconds !== null && world.tick >= mode.seconds * world.hz;

function act(world: World, rules: Rules, body: Body, intent: Intent | undefined) {
  const actor = body.actor!;
  for (const id in actor.cooldowns) actor.cooldowns[id] = Math.max(0, actor.cooldowns[id]! - 1);
  if (intent && (intent.mx !== 0 || intent.my !== 0)) interrupt(world, rules, body, 'move');
  pull(world, rules, body, intent);
  if (intent?.press) {
    const id = rules.kinds[body.kind]!.slots[intent.press];
    if (id) startAction(world, rules, body, id);
  }
  if (actor.action) advanceAction(world, rules, body);
}

/** Whoever has gone beneath something can stay there and come out again, but not go beneath anything else later on. */
function staysLow(world: World, rules: Rules, body: Body) {
  if (currentPhase(rules, body)?.under) return true;
  return body.low && world.bodies.some((b) => b !== body && isUnder(body, b));
}

/** Slides a door for as long as the key is down. Letting go leaves it where it is. */
function pull(world: World, rules: Rules, body: Body, intent: Intent | undefined) {
  const actor = body.actor!;
  const isNew = !actor.using;
  actor.using = intent?.use === true;
  const mover = actor.using ? reachableMover(world, body) : null;
  const pulled = actor.action?.target;
  if (!mover || !intent || (pulled && pulled !== mover.id)) return letGo(rules, body);
  if (actor.action && !pulled) return;
  const opening = wayOf(mover, intent.mx, intent.my, isNew);
  if (!canSlide(mover, opening)) return letGo(rules, body);
  // Everybody in sight of the door is told which way it goes, so that changes only once somebody really pulls.
  if (pulled || startAction(world, rules, body, mover.action, mover.id)) mover.opening = opening;
}

function wish(world: World, rules: Rules, body: Body, intent: Intent | undefined): [number, number] {
  const phase = currentPhase(rules, body);
  const running = body.actor?.action;
  if (phase?.dash && running) {
    const done = (running.ticks + 0.5) / toTicks(world, phase.seconds);
    const speed = phase.dash * (1 + (phase.rush ?? 0) * (2 * done - 1));
    return [running.dx * speed, running.dy * speed];
  }
  if (!body.actor || !intent) return [0, 0];
  const mx = clamp(intent.mx, -1, 1);
  const my = clamp(intent.my, -1, 1);
  const speed = (body.speed * (phase?.move ?? 1)) / Math.max(1, length(mx, my));
  return [mx * speed, my * speed];
}

/** Players' furniture that `body` has come down on. */
const under = (world: World, body: Body) =>
  world.bodies.filter(
    (b) => b !== body && b.actor && !isSafe(world, b) && !b.fall && b.z < body.z + body.height && body.z < b.z + b.height && contact(body, b),
  );

/** Returns whether the body walked by itself. */
function move(world: World, rules: Rules, body: Body, intent: Intent | undefined): boolean {
  if (body.npc) return false;
  if (body.fall) {
    const height = continueFall(body);
    if (height === null) return false;
    world.events.push({ type: 'landed', body: body.id, height });
    const { safe, action } = rules.kinds[body.kind]!.fall;
    if (height > safe) {
      for (const other of under(world, body)) forceAction(world, rules, other, rules.kinds[other.kind]!.fall.action);
      forceAction(world, rules, body, action);
    }
    return false;
  }
  let [wx, wy] = wish(world, rules, body, intent);
  if (body.actor?.hidden && (wx !== 0 || wy !== 0)) {
    const trial: Body = { ...body, vx: 0, vy: 0 };
    moveUnderOwnPower(world, trial, wx, wy);
    const gained = (trial.x - body.x) * wx + (trial.y - body.y) * wy;
    if (gained >= (REAL_MOVE * (wx * wx + wy * wy)) / world.hz) reveal(world, body);
    else wx = wy = 0;
  }
  if (wx !== 0 || wy !== 0 || body.vx !== 0 || body.vy !== 0) moveUnderOwnPower(world, body, wx, wy, currentPhase(rules, body)?.aim);
  return wx !== 0 || wy !== 0;
}

/**
 * Where two strike each other in the same tick, whoever started first has won and is not hurt, if that breaks the other
 * one. Two that charge at each other nearly always meet in one tick, however far apart they started.
 */
function withoutLate(world: World): Damage[] {
  const isBroken = (id: number) => {
    const hp = world.bodies.find((b) => b.id === id)?.actor?.hp;
    return hp !== undefined && world.damage.reduce((sum, d) => sum + (d.to === id ? d.amount : 0), 0) >= hp;
  };
  const cameFirst = (d: Damage) =>
    world.damage.some((o) => o.to === d.by && o.by === d.to && o.began !== undefined && d.began !== undefined && o.began < d.began);
  return world.damage.filter((d) => !(cameFirst(d) && isBroken(d.by)));
}

/**
 * All damage of a tick lands together, so the order of bodies never decides who wins a trade. It counts for everybody who
 * struck in the tick in which something breaks.
 */
function settleDamage(world: World, rules: Rules) {
  world.damage = world.damage.filter((d) => d.cause === LEFT || !world.bodies.some((b) => b.id === d.to && isSafe(world, b)));
  if (world.damage.length > 1) world.damage = withoutLate(world);
  const gone: number[] = [];
  const left = new Set(world.damage.filter((d) => d.cause === LEFT).map((d) => d.to));
  // Something thrown may still hit when whoever threw it is broken already.
  const isPlayer = (id: number) => world.bodies.some((b) => b.id === id && b.actor) || world.debris.some((d) => d.id === id);
  for (const { to, by, amount, cause } of world.damage) {
    const body = world.bodies.find((b) => b.id === to);
    if (!body?.actor) continue;
    const before = body.actor.hp;
    body.actor.hp -= amount;
    world.events.push({ type: 'hit', by, to, damage: amount });
    interrupt(world, rules, body, 'damage');
    if (rules.mode.hurtReveals) reveal(world, body);
    if (before > 0 && body.actor.hp <= 0) {
      gone.push(to);
      const strikers = new Set(world.damage.filter((d) => d.to === to && d.by !== to && d.amount > 0 && isPlayer(d.by)).map((d) => d.by));
      for (const id of strikers) world.broke[id] = (world.broke[id] ?? 0) + 1;
      world.events.push({ type: 'eliminated', body: to, by: [...strikers], cause });
    }
  }
  world.damage = [];
  if (gone.length === 0) return;
  world.out.push(gone.sort((a, b) => a - b));
  for (const body of world.bodies) {
    if (!gone.includes(body.id)) continue;
    world.debris = world.debris.filter((d) => d.id !== body.id);
    world.debris.push({ id: body.id, kind: body.kind, x: body.x, y: body.y, z: body.fall?.toZ ?? body.z, ux: body.ux, uy: body.uy });
    if (!left.has(body.id)) sendToRepair(world, rules, body);
  }
  world.bodies = world.bodies.filter((b) => !gone.includes(b.id));
}
