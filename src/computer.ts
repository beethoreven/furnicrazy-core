import { toTicks } from './actions.ts';
import { attackHit } from './effects.ts';
import { length } from './math.ts';
import type { Body, Intent, World } from './model.ts';
import { reachableMover, shutPanel } from './movers.ts';
import { findPath } from './paths.ts';
import { nextRandom, seedRandom, type RandomState } from './random.ts';
import type { Rules } from './rules.ts';
import { distanceTo } from './shapes.ts';
import { storeyOf } from './storeys.ts';
import { viewOf, type SeenBody } from './view.ts';

type Slot = 'attack' | 'skill';
type Range = readonly [least: number, most: number];
type Place = { x: number; y: number; z: number };

/** Seconds between two looks around. In between it goes on with what it is doing. */
const LOOK = 0.25;
/** Seconds that it stands in its place, the first time and later. */
const FIRST_WAIT: Range = [2, 11];
const WAIT: Range = [4, 13];
/** Seconds from seeing eyes to doing something about them. */
const REACTION: Range = [0.4, 1.1];
/** Metres of a walk to another place. */
const WALK: Range = [3, 12];
/** Farther away nobody is worth leaving one's way for, metres. */
const WORTH_IT = 5;
/** Whether it strikes at a piece without eyes that it comes past: it might be somebody. */
const SUSPICION = 0.08;
const SUSPECT_WITHIN = 1.7;
/** Seconds after which it gives up on somebody it cannot get, or does not see any more. */
const HUNT = 7;
const LOST = 1.2;
/** Seconds that it pulls at a door that does not move, or walks against something. */
const PATIENCE = 2.5;
const STUCK = 0.8;
/** Metres to each side that it keeps free on its way, where that is possible. Narrow passages do with less. */
const ROOM = 0.5;
/** So much of the house is looked through for a way; a longer one is not worth the time it takes. */
const MOST_PLACES = 5000;
const STILL: Intent = { mx: 0, my: 0 };

type Plan =
  | { do: 'wait'; until: number }
  | { do: 'go'; path: number[] }
  | { do: 'hide' }
  /** `eyes`: whether it has ever seen that this is somebody, and not only suspects it. */
  | { do: 'hunt'; prey: number; at: Place; since: number; seen: number; eyes: boolean; struck: boolean; path: number[] };

/** With this a full match is lively, but about half of eight computers are still there after a minute in a large house. */
const USUAL: Temper = { boldness: 0.35 };
export interface Temper {
  /** 0 never attacks, 1 goes for everybody it sees. */
  boldness: number;
  /** Whom it leaves alone, by the id of the body. */
  spares?: (body: number) => boolean;
}

/** How far from the middle of a piece one of its attacks still hurts while it walks on, metres. 0 if it never hurts. */
function reachOf(rules: Rules, id: string, slot: Slot): number {
  const kind = rules.kinds[id]!;
  let run = 0;
  let far = 0;
  for (const phase of rules.actions[kind.slots[slot] ?? '']?.phases ?? []) {
    run += (phase.dash ?? kind.speed * phase.move * 0.5) * phase.seconds;
    for (const ref of phase.each ?? []) {
      if (ref.use !== attackHit.name) continue;
      const { area, damage } = attackHit.params.parse(ref.with);
      if (damage <= 0) continue;
      far = Math.max(far, run + (area.kind === 'cone' ? area.range : area.kind === 'sweep' ? area.length + area.half : kind.depth / 2 + area.grow));
    }
  }
  return far;
}

/**
 * Plays like somebody at a keyboard: it says which keys are down, and knows only what a player in its place could see. It
 * hides, moves to another place after a while, goes for whoever shows eyes, and now and then strikes at something that only
 * might be somebody.
 */
export class Computer {
  private readonly random: RandomState;
  private readonly temper: Temper;
  private readonly reaction: number;
  private plan: Plan | null = null;
  private looksAt: number;
  /** Since when it sees somebody's eyes, and whether it wants to do something about them. */
  private readonly noticed = new Map<number, { tick: number; wants: boolean }>();
  /** What it has come past and thought about, or has struck in vain. */
  private readonly harmless = new Set<number>();
  private reaches: Record<Slot, number> | null = null;
  private last = { x: 0, y: 0, tick: 0 };
  private aside: { mx: number; my: number; until: number } | null = null;
  private pulls: { door: string; since: number; open: number } | null = null;

  constructor(seed: number, temper = USUAL) {
    this.random = seedRandom(seed, 'computer');
    this.temper = temper;
    this.reaction = this.between(REACTION);
    // Not all of them look around in the same tick.
    this.looksAt = Math.floor(this.between([0, 8]));
  }

  private between = ([least, most]: Range) => least + nextRandom(this.random) * (most - least);
  private chance = (share: number) => nextRandom(this.random) < share;

  /** The keys for this tick. */
  next(world: World, rules: Rules, body: Body): Intent {
    if (!body.actor || body.fall) return STILL;
    this.plan ??= { do: 'wait', until: world.tick + toTicks(world, this.between(FIRST_WAIT)) };
    if (world.tick >= this.looksAt) {
      this.looksAt = world.tick + toTicks(world, LOOK);
      this.look(world, rules, body);
    }
    return this.carryOut(world, rules, body);
  }

  /** Sees who is there and makes up its mind. */
  private look(world: World, rules: Rules, body: Body) {
    const seen = viewOf(world, rules, body).bodies.filter((b) => !rules.kinds[b.kind]!.npc && !this.temper.spares?.(b.key));
    this.notice(world, seen);
    const plan = this.plan!;
    if (plan.do === 'hunt') return this.goOnHunting(world, body, plan, seen);
    const foe = this.nearestFoe(world, body, seen);
    if (foe && (plan.do !== 'wait' || this.isInReach(rules, body, foe))) return this.hunt(world, foe, true);
    if (plan.do === 'wait') {
      if (world.tick >= plan.until) this.goSomewhere(world, body);
      return;
    }
    if (plan.do !== 'go') return;
    const suspect = this.suspect(body, seen);
    if (suspect) return this.hunt(world, suspect, false);
    if (this.isStuck(world, body)) {
      this.stepAside(world);
      this.goSomewhere(world, body);
    }
  }

  private notice(world: World, seen: SeenBody[]) {
    const eyes = new Set(seen.filter((b) => b.alive).map((b) => b.key));
    for (const key of this.noticed.keys()) if (!eyes.has(key)) this.noticed.delete(key);
    for (const key of eyes) {
      this.harmless.delete(key);
      if (!this.noticed.has(key)) this.noticed.set(key, { tick: world.tick, wants: this.chance(this.temper.boldness) });
    }
  }

  private nearestFoe(world: World, body: Body, seen: SeenBody[]): SeenBody | null {
    const patience = toTicks(world, this.reaction);
    const foes = seen.filter((b) => {
      const known = this.noticed.get(b.key);
      return known?.wants && world.tick - known.tick >= patience && isLevel(body, b) && gapTo(body, b) < WORTH_IT;
    });
    return foes.toSorted((a, b) => gapTo(body, a) - gapTo(body, b))[0] ?? null;
  }

  /** Something it has not thought about yet and that it comes past closely. */
  private suspect(body: Body, seen: SeenBody[]): SeenBody | null {
    for (const b of seen) {
      if (b.alive || this.harmless.has(b.key) || !isLevel(body, b) || gapTo(body, b) > SUSPECT_WITHIN) continue;
      this.harmless.add(b.key);
      if (this.temper.boldness > 0 && this.chance(SUSPICION)) return b;
    }
    return null;
  }

  private hunt(world: World, prey: SeenBody, eyes: boolean) {
    this.plan = { do: 'hunt', prey: prey.key, at: { ...prey }, since: world.tick, seen: world.tick, eyes, struck: false, path: [] };
  }

  private goOnHunting(world: World, body: Body, plan: Extract<Plan, { do: 'hunt' }>, seen: SeenBody[]) {
    const prey = seen.find((b) => b.key === plan.prey);
    if (prey) {
      Object.assign(plan, { at: { x: prey.x, y: prey.y, z: prey.z }, seen: world.tick, eyes: plan.eyes || prey.alive !== undefined });
      // It has struck and nothing broke: a fake one.
      if (plan.struck && !plan.eyes && !body.actor!.action) this.harmless.add(plan.prey);
    }
    const isOver = this.harmless.has(plan.prey) && !plan.eyes && plan.struck;
    const isLost = world.tick - plan.seen > toTicks(world, LOST);
    if (isOver || isLost || world.tick - plan.since > toTicks(world, HUNT)) return this.goSomewhere(world, body);
    // Something low that can be seen over is in the way.
    if (this.isStuck(world, body)) plan.path = this.wayTo(world, body, plan.at);
  }

  private isStuck(world: World, body: Body) {
    const isBusy = body.actor!.action !== null || this.aside !== null;
    if (isBusy || length(body.x - this.last.x, body.y - this.last.y) > 0.25) this.last = { x: body.x, y: body.y, tick: world.tick };
    return world.tick - this.last.tick > toTicks(world, STUCK);
  }
  private stepAside(world: World) {
    const angle = this.between([0, 2 * Math.PI]);
    this.aside = { mx: Math.cos(angle), my: Math.sin(angle), until: world.tick + toTicks(world, 0.4) };
  }

  /** Off to another place, mostly on the same storey. */
  private goSomewhere(world: World, body: Body) {
    this.last = { x: body.x, y: body.y, tick: world.tick };
    const here = storeyOf(world.storeys, body.z);
    const isStaying = this.chance(0.75);
    const floors = world.solids.filter((s) => s.stand && s.top === world.storeys[s.storey] && (!isStaying || s.storey === here));
    let path: number[] = [];
    // Many places are thought of, but the way to only one of them is worked out at a time.
    for (let attempt = 0; attempt < 12 && floors.length > 0; attempt++) {
      const f = floors[Math.floor(this.between([0, floors.length]))]!;
      const goal = { x: this.between([f.x - f.hx, f.x + f.hx]), y: this.between([f.y - f.hy, f.y + f.hy]), z: f.top };
      const far = length(goal.x - body.x, goal.y - body.y);
      if (far < WALK[0] || far > WALK[1]) continue;
      path = this.wayTo(world, body, goal);
      break;
    }
    if (path.length > 0) this.plan = { do: 'go', path };
    // Whoever is waiting goes on waiting and thinks of somewhere else at the next look.
    else if (this.plan!.do !== 'wait') this.plan = { do: 'hide' };
  }
  private wayTo(world: World, body: Body, goal: Place) {
    const roomy = findPath(world, body, goal, { clearance: ROOM, most: MOST_PLACES });
    // The first place is where it stands already.
    return (roomy.length > 0 ? roomy : findPath(world, body, goal, { most: MOST_PLACES })).slice(3);
  }

  private carryOut(world: World, rules: Rules, body: Body): Intent {
    const plan = this.plan!;
    const actor = body.actor!;
    if (this.aside) {
      const { until, ...way } = this.aside;
      if (world.tick < until) return way;
      this.aside = null;
    }
    switch (plan.do) {
      case 'wait':
        return STILL;
      case 'hide':
        if (actor.hidden) this.plan = { do: 'wait', until: world.tick + toTicks(world, this.between(WAIT)) };
        return actor.hidden || actor.action ? STILL : { ...STILL, press: 'hide' };
      case 'go':
        return this.follow(world, body, plan.path) ?? ((this.plan = { do: 'hide' }), STILL);
      case 'hunt':
        return this.strike(world, rules, body, plan);
    }
  }

  /** Towards the prey, and at it as soon as it can be reached. */
  private strike(world: World, rules: Rules, body: Body, plan: Extract<Plan, { do: 'hunt' }>): Intent {
    const round = plan.path.length > 0 ? this.follow(world, body, plan.path) : null;
    if (round) return round;
    const [dx, dy] = [plan.at.x - body.x, plan.at.y - body.y];
    const far = length(dx, dy) || 1;
    const way = { mx: dx / far, my: dy / far };
    if (body.actor!.action) return way;
    const isFacing = body.ux * way.mx + body.uy * way.my > 0.92;
    const slot = isFacing ? this.readySlot(rules, body, plan.at) : null;
    if (!slot) return way;
    plan.struck = true;
    return { ...way, press: slot };
  }

  private readySlot(rules: Rules, body: Body, at: Place): Slot | null {
    const isReady = (slot: Slot) => {
      const id = rules.kinds[body.kind]!.slots[slot];
      return id !== undefined && !(body.actor!.cooldowns[id]! > 0) && length(at.x - body.x, at.y - body.y) - 0.25 < this.reachesOf(rules, body)[slot] * 0.85;
    };
    if (isReady('skill') && (!isReady('attack') || this.chance(0.3))) return 'skill';
    return isReady('attack') ? 'attack' : null;
  }
  private reachesOf = (rules: Rules, { kind }: Body) => (this.reaches ??= { attack: reachOf(rules, kind, 'attack'), skill: reachOf(rules, kind, 'skill') });
  private isInReach = (rules: Rules, body: Body, b: SeenBody) => gapTo(body, b) < Math.max(...Object.values(this.reachesOf(rules, body))) * 0.85;

  /** The next bit of a way, sliding doors open that are on it. Null at the end. */
  private follow(world: World, body: Body, path: number[]): Intent | null {
    while (path.length > 0 && length(path[0]! - body.x, path[1]! - body.y) < 0.4) path.splice(0, 3);
    if (path.length === 0) return null;
    const door = this.doorOn(world, body, path);
    if (door) return door;
    const [dx, dy] = [path[0]! - body.x, path[1]! - body.y];
    const far = length(dx, dy);
    return { mx: dx / far, my: dy / far };
  }

  private doorOn(world: World, body: Body, path: number[]): Intent | null {
    const mover = reachableMover(world, body);
    if (!mover || mover.open > 0.92) return (this.pulls = null);
    const panel = shutPanel(world, mover);
    let isOnWay = false;
    for (let i = 0; i < Math.min(path.length, 18); i += 3) isOnWay ||= distanceTo(panel, path[i]!, path[i + 1]!) < 0.2;
    if (!isOnWay) return (this.pulls = null);
    if (this.pulls?.door !== mover.id || mover.open > this.pulls.open + 0.01) this.pulls = { door: mover.id, since: world.tick, open: mover.open };
    if (world.tick - this.pulls.since > toTicks(world, PATIENCE)) {
      // Something stands in the way of the panel.
      this.pulls = null;
      path.length = 0;
      return null;
    }
    // The direction says that it is to go open, wherever it was going before.
    const far = length(mover.travelX, mover.travelY);
    return { mx: mover.travelX / far, my: mover.travelY / far, use: true };
  }
}

/** Whoever stands clearly higher or lower cannot be struck. */
const isLevel = (body: Body, b: Place) => Math.abs(body.z - b.z) <= 0.25;
/** From the middle of one's own piece to about the edge of another. */
const gapTo = (body: Body, b: Place) => Math.max(0, length(b.x - body.x, b.y - body.y) - 0.25);
