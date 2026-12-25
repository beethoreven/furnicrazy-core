import type { Body, Phase, World } from './model.ts';
import { nextRandom } from './random.ts';
import type { Rules } from './rules.ts';

export const toTicks = (world: World, seconds: number) => Math.max(1, Math.round(seconds * world.hz));

export function currentPhase(rules: Rules, body: Body): Phase | null {
  const running = body.actor?.action;
  return running ? rules.actions[running.id]!.phases[running.phase]! : null;
}

export function reveal(world: World, body: Body) {
  if (!body.actor?.hidden) return;
  body.actor.hidden = false;
  body.actor.revealedTick = world.tick;
}

/** Just back from being repaired. */
export const isSafe = (world: World, body: Body) => body.actor !== null && world.tick < body.actor.safeUntil;

export function startAction(world: World, rules: Rules, body: Body, id: string, target: string | null = null) {
  const actor = body.actor;
  const def = rules.actions[id];
  if (!actor || !def || actor.action || body.fall || (actor.cooldowns[id] ?? 0) > 0) return false;
  // While hidden, an action either reveals or does not start: nothing may change that others could notice.
  if (actor.hidden && !def.reveals) return false;
  const { attack, skill } = rules.kinds[body.kind]!.slots;
  if (isSafe(world, body) && (id === attack || id === skill)) return false;
  if (def.reveals) reveal(world, body);
  actor.action = { id, phase: 0, ticks: 0, began: world.tick, luck: nextRandom(world.random.play!), dx: body.ux, dy: body.uy, target, hits: {} };
  return true;
}

/** Clears the running action and anything it had changed on the body, however it ended. */
function endAction(rules: Rules, body: Body) {
  body.actor!.action = null;
  body.stepUp = rules.kinds[body.kind]!.stepUp;
}

export function interrupt(world: World, rules: Rules, body: Body, reason: string) {
  const running = body.actor?.action;
  if (!running) return;
  const def = rules.actions[running.id]!;
  if (!def.interruptedBy.includes(reason)) return;
  endAction(rules, body);
  body.actor!.cooldowns[running.id] = toTicks(world, def.retryAfter);
  world.events.push({ type: 'interrupted', body: body.id, action: running.id, reason });
}

/** Ends an action that goes on while a key is down. */
export function letGo(rules: Rules, body: Body) {
  const running = body.actor!.action;
  if (running && rules.actions[running.id]!.whileHeld) endAction(rules, body);
}

/** Puts an action on the body whatever it was doing. */
export function forceAction(world: World, rules: Rules, body: Body, id: string) {
  if (!body.actor) return;
  interrupt(world, rules, body, 'forced');
  endAction(rules, body);
  body.actor.cooldowns[id] = 0;
  startAction(world, rules, body, id);
}

export function advanceAction(world: World, rules: Rules, body: Body) {
  const running = body.actor!.action!;
  const def = rules.actions[running.id]!;
  const phase = def.phases[running.phase]!;
  const total = toTicks(world, phase.seconds);
  const progress = (running.ticks + 1) / total;
  if (phase.aim !== undefined) [running.dx, running.dy] = [body.ux, body.uy];
  const run = (moment: 'enter' | 'each' | 'exit') => {
    for (const ref of phase[moment] ?? []) rules.effects[ref.use]!.run({ world, rules, body, action: running, progress }, ref.with);
  };
  if (running.ticks === 0) run('enter');
  run('each');
  if (++running.ticks < total) return;
  run('exit');
  running.phase++;
  running.ticks = 0;
  if (running.phase < def.phases.length) return;
  if (def.whileHeld) {
    running.phase = 0;
    return;
  }
  endAction(rules, body);
  body.actor!.cooldowns[running.id] = toTicks(world, def.cooldown);
}
