import { toTicks } from './actions.ts';
import { length } from './math.ts';
import type { Body, Intent, World } from './model.ts';
import { reachableMover, shutPanel } from './movers.ts';
import { findPath, prepareWays } from './paths.ts';
import { fitsBeneath } from './push.ts';
import { nextRandom, randomFor, type RandomState, type Seed } from './random.ts';
import type { Rules } from './rules.ts';
import { distanceTo } from './shapes.ts';
import { storeyOf } from './storeys.ts';
import { farOf, strokesOf } from './strokes.ts';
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
/** How often it hides beneath something if it can, how far it goes for that, and how near it begins to duck, metres. */
const DUCKS = 0.6;
const COVER_WITHIN = 6;
const DUCK_FROM = 1.3;
/** Somebody in a rage or on the hunt is run away from if they are as near as this, metres. */
const FEAR = 4.5;
const TOO_NEAR = 1.8;
/** Whoever gets nearer than this can bite, metres. */
const ARMS_LENGTH = 1.1;
/** Ways to safety that are thought of at a time. */
const MOST_WAYS = 4;
/** Whoever must not be touched is walked around at this distance, metres. */
const BERTH = 1.3;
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
  /** Away from somebody of the house. */
  | { do: 'flee'; path: number[]; from: Place }
  | { do: 'hide' }
  /** Beneath something that it sees. */
  | { do: 'duck'; at: Place; path: number[]; since: number; down: boolean }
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
const reachOf = (rules: Rules, id: string, slot: Slot) =>
  Math.max(0, ...strokesOf(rules, id, slot).flatMap((s) => (s.damage > 0 ? [s.ahead + farOf(s, rules.kinds[id]!)] : [])));

/**
 * Plays like somebody at a keyboard: it says which keys are down, and knows only what a player in its place could see. It
 * hides, moves to another place after a while, goes for whoever shows eyes, and now and then strikes at something that only
 * might be somebody. It keeps clear of the people of the house, and runs from them when they are after somebody.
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
  /** How near the danger was at the last look. */
  private fear = Infinity;
  /** Those it sees who are not to be touched. */
  private delicate: SeenBody[] = [];
  /** Which life it is in, told by when it was last repaired. */
  private life: number | null = null;
  private pulls: { door: string; since: number; open: number } | null = null;

  constructor(seed: Seed, temper = USUAL) {
    this.random = randomFor(seed, 'computer');
    this.temper = temper;
    this.reaction = this.between(REACTION);
    // Not all of them look around in the same tick.
    this.looksAt = Math.floor(this.between([0, 8]));
  }

  /** To be called before a match in which computers play, so that nobody has to wait for them in the middle of it. */
  static prepare(world: World) {
    prepareWays(world, ROOM);
    prepareWays(world);
  }

  private between = ([least, most]: Range) => least + nextRandom(this.random) * (most - least);
  private chance = (share: number) => nextRandom(this.random) < share;

  /** The keys for this tick. */
  next(world: World, rules: Rules, body: Body): Intent {
    if (!body.actor || body.fall) return STILL;
    if (body.actor.safeUntil !== this.life) this.beginAnew(world, body, this.life !== null);
    this.plan ??= { do: 'wait', until: world.tick + toTicks(world, this.between(FIRST_WAIT)) };
    if (world.tick >= this.looksAt) {
      this.looksAt = world.tick + toTicks(world, LOOK);
      this.look(world, rules, body);
    }
    return this.around(body, this.carryOut(world, rules, body));
  }

  /** Back from being repaired it stands somewhere else, in full view, and had better go. */
  private beginAnew(world: World, body: Body, isBack: boolean) {
    this.life = body.actor!.safeUntil;
    if (!isBack) return;
    [this.aside, this.pulls, this.fear] = [null, null, Infinity];
    this.noticed.clear();
    this.plan = { do: 'go', path: [] };
    this.goSomewhere(world, body);
  }

  /** Sees who is there and makes up its mind. */
  private look(world: World, rules: Rules, body: Body) {
    const all = viewOf(world, rules, body).bodies;
    const around = all.filter((b) => !rules.kinds[b.kind]!.npc);
    const seen = around.filter((b) => !this.temper.spares?.(b.key));
    this.notice(world, seen);
    this.delicate = all.filter((b) => rules.mode.triggers.some((t) => t.npc === b.kind));
    const danger = all.filter((b) => isOnTheHunt(rules, b) && gapTo(body, b) < FEAR).toSorted((a, b) => gapTo(body, a) - gapTo(body, b))[0];
    if (!danger) this.fear = Infinity;
    const plan = this.plan!;
    if (plan.do === 'duck' && plan.down) return;
    if (danger && this.isAfraid(body, danger)) return this.flee(world, rules, body, danger);
    if (plan.do === 'flee') return void (this.plan = { do: 'hide' });
    if (plan.do === 'duck') return;
    if (plan.do === 'hunt') return this.goOnHunting(world, body, plan, seen);
    const foe = this.nearestFoe(world, body, seen);
    if (foe && (plan.do !== 'wait' || this.isInReach(rules, body, foe))) return this.hunt(world, foe, true);
    if (plan.do === 'wait') {
      if (world.tick >= plan.until && !this.goBeneath(world, rules, body, around)) this.goSomewhere(world, body);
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
      return known?.wants && !b.safe && world.tick - known.tick >= patience && isLevel(body, b) && gapTo(body, b) < WORTH_IT;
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
      // It has struck and nothing broke: real furniture.
      if (plan.struck && !plan.eyes && !body.actor!.action) this.harmless.add(plan.prey);
    }
    const isOver = this.harmless.has(plan.prey) && !plan.eyes && plan.struck;
    const isLost = world.tick - plan.seen > toTicks(world, LOST);
    if (isOver || isLost || world.tick - plan.since > toTicks(world, HUNT)) return this.goSomewhere(world, body);
    // Something low that can be seen over is in the way.
    if (this.isStuck(world, body)) plan.path = this.wayTo(world, body, plan.at);
  }

  /** Off to something that it can go beneath, if it is made for that and wants to. */
  private goBeneath(world: World, rules: Rules, body: Body, around: SeenBody[]): boolean {
    const skill = rules.kinds[body.kind]!.slots.skill ?? '';
    if (!rules.actions[skill]?.phases.some((phase) => phase.under) || body.actor!.cooldowns[skill]! > 0) return false;
    const covers = around.filter((b) => fitsBeneath(body, rules.kinds[b.kind]!) && isLevel(body, b) && gapTo(body, b) > 0.3 && gapTo(body, b) < COVER_WITHIN);
    if (covers.length === 0 || !this.chance(DUCKS)) return false;
    const { x, y, z } = covers[Math.floor(this.between([0, covers.length]))]!;
    this.plan = { do: 'duck', at: { x, y, z }, path: this.wayTo(world, body, { x, y, z }), since: world.tick, down: false };
    return true;
  }

  /** Hidden it is one piece of furniture among many, unless somebody comes straight at it. */
  private isAfraid(body: Body, danger: SeenBody) {
    const [gap, before] = [gapTo(body, danger), this.fear];
    this.fear = gap;
    return !body.actor!.hidden || (gap < TOO_NEAR && gap < before);
  }

  /** To the place farthest from somebody of those that it reaches before them. */
  private flee(world: World, rules: Rules, body: Body, from: SeenBody) {
    const { speed } = rules.kinds[from.kind]!;
    const { plan } = this;
    if (plan?.do === 'flee' && plan.path.length > 0 && lead(body, plan.path, from, speed) > ARMS_LENGTH) return void (plan.from = from);
    const here = storeyOf(world.storeys, body.z);
    const floors = world.solids.filter((s) => s.stand && s.storey === here && s.top === world.storeys[here]);
    let best: number[] = [];
    let farthest = -Infinity;
    for (let attempt = 0, ways = 0; attempt < 24 && ways < MOST_WAYS && floors.length > 0; attempt++) {
      const f = floors[Math.floor(this.between([0, floors.length]))]!;
      const goal = { x: this.between([f.x - f.hx, f.x + f.hx]), y: this.between([f.y - f.hy, f.y + f.hy]), z: f.top };
      const far = length(goal.x - body.x, goal.y - body.y);
      if (far < WALK[0] / 2 || far > WALK[1]) continue;
      const path = this.wayTo(world, body, goal);
      ways++;
      if (path.length === 0) continue;
      const ahead = lead(body, path, from, speed);
      const good = ahead > ARMS_LENGTH ? length(goal.x - from.x, goal.y - from.y) : ahead - ARMS_LENGTH;
      if (good > farthest) [best, farthest] = [path, good];
    }
    this.plan = { do: 'flee', path: best, from };
  }

  /** Turns aside from those who are not to be touched. */
  private around(body: Body, intent: Intent): Intent {
    if (intent.press || (intent.mx === 0 && intent.my === 0)) return intent;
    for (const b of this.delicate) {
      const [dx, dy] = [b.x - body.x, b.y - body.y];
      const far = length(dx, dy) || 1;
      const ahead = (dx * intent.mx + dy * intent.my) / far;
      if (far > BERTH || ahead < 0.3) continue;
      const side = intent.mx * dy - intent.my * dx > 0 ? 1 : -1;
      return { ...intent, mx: (dy / far) * side, my: (-dx / far) * side };
    }
    return intent;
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
      case 'flee':
        return this.follow(world, body, plan.path) ?? awayFrom(body, plan.from);
      case 'go':
        return this.follow(world, body, plan.path) ?? ((this.plan = { do: 'hide' }), STILL);
      case 'duck':
        return this.duck(world, body, plan);
      case 'hunt':
        return this.strike(world, rules, body, plan);
    }
  }

  /** Goes near, ducks, and stays beneath the middle until it is hidden. */
  private duck(world: World, body: Body, plan: Extract<Plan, { do: 'duck' }>): Intent {
    const actor = body.actor!;
    const [dx, dy] = [plan.at.x - body.x, plan.at.y - body.y];
    const far = length(dx, dy);
    const isOver = plan.down && !actor.action;
    if (isOver || world.tick - plan.since > toTicks(world, HUNT)) {
      this.plan = { do: 'hide' };
      return STILL;
    }
    if (!plan.down) {
      if (far > DUCK_FROM) return this.follow(world, body, plan.path) ?? { mx: dx / far, my: dy / far };
      plan.down = true;
      return { mx: dx / far, my: dy / far, press: 'skill' };
    }
    return far < 0.06 ? STILL : { mx: dx / Math.max(far, 0.3), my: dy / Math.max(far, 0.3) };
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

/** Somebody of the house who is after somebody, as everybody can see from how they behave. */
const isOnTheHunt = (rules: Rules, { kind, alive }: SeenBody) => rules.kinds[kind]!.npc?.hurries?.includes(alive?.action?.id.split('.').at(-1) ?? '') === true;
function awayFrom(body: Body, { x, y }: Place): Intent {
  const far = length(body.x - x, body.y - y) || 1;
  return { mx: (body.x - x) / far, my: (body.y - y) / far };
}
/** How much room is left at the narrowest place of a way, metres, if somebody goes straight for that place. */
function lead(body: Body, path: number[], from: Place, speed: number) {
  let [x, y, gone, least] = [body.x, body.y, 0, Infinity];
  for (let i = 0; i < path.length; i += 3) {
    gone += length(path[i]! - x, path[i + 1]! - y);
    [x, y] = [path[i]!, path[i + 1]!];
    least = Math.min(least, length(x - from.x, y - from.y) - (gone / body.speed) * speed);
  }
  return least;
}

/** Whoever stands clearly higher or lower cannot be struck. */
const isLevel = (body: Body, b: Place) => Math.abs(body.z - b.z) <= 0.25;
/** From the middle of one's own piece to about the edge of another. */
const gapTo = (body: Body, b: Place) => Math.max(0, length(b.x - body.x, b.y - body.y) - 0.25);
