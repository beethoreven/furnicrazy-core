import type { RandomState } from './random.ts';
import type { Scene } from './scene/compile.ts';
import type { Placed } from './shapes.ts';

/** Refers to a registered behaviour by name. */
export interface Ref {
  use: string;
  with?: unknown;
  /** Tells apart several of the same behaviour in one action; the rules do not read it. */
  name?: string;
}

/** A fixed part of the house: a wall, a counter, one step of a stair, a door panel. */
export interface Solid extends Placed {
  id: string;
  bottom: number;
  top: number;
  /** Bodies may stand on top. */
  stand: boolean;
  blocksMove: boolean;
  blocksSight: boolean;
  /** Index of the storey it belongs to. */
  storey: number;
}
/** A solid that slides, such as a door panel. `open` runs from 0 to 1. */
export interface Mover {
  id: string;
  homeX: number;
  homeY: number;
  travelX: number;
  travelY: number;
  open: number;
  /** Where a pull goes. It stays that way until an end is reached, or whoever pulls says otherwise. */
  opening: boolean;
  /** The timed action that slides it. */
  action: string;
}

export interface RunningAction {
  id: string;
  phase: number;
  ticks: number;
  /** Tick in which it was started. */
  began: number;
  /** Drawn when it was started, from 0 to 1, for whatever is left to chance in it. */
  luck: number;
  /** Its direction: the one it was started in, unless the phase aims. */
  dx: number;
  dy: number;
  target: string | null;
  /** Body id -> first tick at which it can be hit again. */
  hits: Record<number, number>;
}
/** What makes a body a player's furniture. A decoy has none: it cannot act, be hurt or be broken. */
export interface Actor {
  hp: number;
  hidden: boolean;
  /** When it last finished hiding, and when it last came alive. */
  hiddenTick: number;
  revealedTick: number;
  /** Until this tick nothing can hurt it, and it cannot attack. */
  safeUntil: number;
  action: RunningAction | null;
  /** Whether the key for things of the house was down in the last tick. */
  using: boolean;
  cooldowns: Record<string, number>;
}
/** What makes a body somebody of the house, such as a crawling baby. The rules move it by its kind's brain. */
export interface Npc {
  state: string;
  /** Tick at which the state began. */
  since: number;
  /** Direction it is heading in. */
  wayX: number;
  wayY: number;
  /** Tick until which it goes on with what it does. */
  until: number;
  /** Body it is after, and the body on whose behalf. */
  target: number | null;
  source: number | null;
  /** It knows where the target is, even hidden. */
  knows: boolean;
  /** Places still to walk to, as x, y, z triples; next one first. */
  path: number[];
  pathTick: number;
  /** Where it was a tick ago, and for how many ticks it has hardly got any farther although it walks. */
  wasX: number;
  wasY: number;
  stuck: number;
  homeX: number;
  homeY: number;
  homeZ: number;
}
/** Somebody who is on the way in. */
export interface Summons {
  kind: string;
  tick: number;
  target: number;
  source: number;
  knows: boolean;
}
export interface Fall {
  fromX: number;
  fromY: number;
  fromZ: number;
  toX: number;
  toY: number;
  toZ: number;
  ticks: number;
  total: number;
  support: string;
}
/** Furniture and people. Hidden players and decoys are the same thing except for `actor`. */
export interface Body extends Placed {
  id: number;
  kind: string;
  z: number;
  height: number;
  mass: number;
  speed: number;
  turn: number;
  stepUp: number;
  support: string;
  /** Velocity from knocks and pulls, not from walking. */
  vx: number;
  vy: number;
  /** Displacement in the current tick; tells which way a push goes. */
  travelX: number;
  travelY: number;
  fall: Fall | null;
  hitTick: number;
  /** Goes beneath other furniture instead of pushing it: while its action says so, and after that until it is out from under everything. */
  low: boolean;
  actor: Actor | null;
  npc: Npc | null;
}
/** Something that was thrown. It goes on by itself, whatever becomes of whoever threw it. */
export interface Thrown {
  id: number;
  look: string;
  by: number;
  x: number;
  y: number;
  /** The floor it was thrown from; it flies a little above that. */
  z: number;
  /** Metres per second. */
  vx: number;
  vy: number;
  /** Half its width, metres. */
  r: number;
  /** Metres still to fly; 0 once it has come down. */
  left: number;
  /** All the metres it was to fly. */
  far: number;
  /** Ticks for which it lies on the floor. */
  stays: number;
  damage: number;
  knock: number;
  reachUp: number;
  reachDown: number;
  cause: string;
}
/** Left behind when a player's furniture breaks. Decoys never break, so debris always means a player. */
export interface Debris {
  id: number;
  kind: string;
  x: number;
  y: number;
  z: number;
  ux: number;
  uy: number;
}
/** Broken furniture that is going to come back. */
export interface Repair {
  /** As it was when it broke. */
  body: Body;
  /** Tick from which on it can come back. */
  back: number;
}
export type WorldEvent =
  | { type: 'hit'; by: number; to: number; damage: number }
  | { type: 'interrupted'; body: number; action: string; reason: string }
  | { type: 'landed'; body: number; height: number }
  /** A player's furniture and one of the people began to touch. */
  | { type: 'touch'; body: number; npc: number }
  | { type: 'summoned'; target: number; source: number }
  /** `by`: the players it counts for, which is nobody if it was none of them. */
  | { type: 'eliminated'; body: number; by: number[]; cause: string };
export interface Damage {
  to: number;
  by: number;
  amount: number;
  cause: string;
  /** Tick in which the attack was started, unless it goes on without whoever made it. */
  began?: number;
}
/** Everything that changes during a match. Plain data: a JSON copy continues identically. */
export interface World {
  tick: number;
  hz: number;
  /** Height of every floor, lowest first. */
  storeys: number[];
  entrances: { x: number; y: number; z: number; tags: string[] }[];
  solids: Solid[];
  movers: Mover[];
  bodies: Body[];
  thrown: Thrown[];
  /** At most one for each player: what is left of the last time. */
  debris: Debris[];
  repairs: Repair[];
  /** Where furniture can be put, and what has to stay free. */
  zones: Scene['zones'];
  clear: Scene['clear'];
  damage: Damage[];
  events: WorldEvent[];
  summons: Summons[];
  /** Pairs that touched in the last tick, as "body:npc". */
  touching: string[];
  random: Record<string, RandomState>;
  /** Eliminated bodies, first out first; those out in the same tick share an entry. */
  out: number[][];
  /** Body id -> how many opponents that player has broken. */
  broke: Record<number, number>;
  /** The match has ended, and nothing changes any more. */
  over: boolean;
}

export type Slot = 'attack' | 'skill' | 'jump' | 'hide';
export interface Intent {
  /** -1, 0 or 1 on each axis; anything between is allowed. */
  mx: number;
  my: number;
  press?: Slot;
  /** The key for things of the house is down. A door slides for as long as it is. */
  use?: boolean;
}

export interface Phase {
  name: string;
  seconds: number;
  /** Multiplies walking speed. */
  move: number;
  /** Metres per second in the direction of the action, on average over the phase. */
  dash?: number;
  /** The dash begins slowly and ends fast: 0 is even, 1 begins from standing. */
  rush?: number;
  /** The action points wherever the body faces, instead of where it was started. The number multiplies how fast the body turns. */
  aim?: number;
  /** Meanwhile it goes beneath other furniture. */
  under?: boolean;
  /** Cannot be pushed while in this phase. */
  anchored?: boolean;
  enter?: Ref[];
  each?: Ref[];
  exit?: Ref[];
}
/** Attacks, skills, jumps, hiding, sliding a door and being dizzy all use this. */
export interface ActionDef {
  id: string;
  phases: Phase[];
  cooldown: number;
  /** 'move', 'damage', 'forced' */
  interruptedBy: string[];
  retryAfter: number;
  reveals: boolean;
  /** For whoever performs it, the thing it slides counts as shut until the action ends. */
  blindToTarget?: boolean;
  /** Goes on for as long as the key is down, instead of a set time. */
  whileHeld?: boolean;
}
export interface Kind {
  id: string;
  width: number;
  depth: number;
  height: number;
  mass: number;
  speed: number;
  turn: number;
  stepUp: number;
  hp: number;
  /** Seconds it takes to slide a door from shut to open. */
  doorSeconds: number;
  /** Eye height above its own feet. */
  eye: number;
  /** How far it sees, in metres. */
  sight: number;
  /** How high its jump looks. Only for show; what it can get onto is decided by its actions. */
  hop: number;
  slots: Partial<Record<Slot, string>>;
  /** Falling further than `safe` metres forces `action` on a player's furniture. */
  fall: { safe: number; action: string };
  /** Only for people. */
  npc?: {
    brain: Ref;
    /** 'yields': gives way to furniture and never moves it. 'ghost': walks through furniture. */
    contact: 'yields' | 'ghost';
    /** What it does while it is after somebody. It is in such a hurry then that it walks through furniture even if it gives way at other times. */
    hurries?: string[];
  };
}
/** Something that happens in a mode when a player's furniture touches one of the people. */
export interface Trigger {
  on: 'touch';
  npc: string;
  do: Ref[];
}
export interface Mode {
  id: string;
  players: [min: number, max: number];
  /** For every 100 square metres of floor, unless there is no room for as many. */
  decoys: number;
  /** How far around one's own furniture the picture reaches, in metres. The same for all, whatever they can see. */
  framed: number;
  /** The match ends after this many seconds; null for no limit. */
  seconds: number | null;
  /** What it is worth to break an opponent, to be whole at the end, and never to have been broken on top of that. */
  points: { broke: number; survived: number; unbroken: number };
  hurtReveals: boolean;
  /** Whatever breaks comes back `after` seconds and is `safe` for so many more; null if it is gone for good. */
  repair: { after: number; safe: number } | null;
  /** What else ends the match. */
  ending: Ref;
  /** `count` in a small house, and in a large one as many as there are times `every` square metres of floor; of each of the kinds by turns. */
  people: { kinds: string[]; count: number; every: number }[];
  triggers: Trigger[];
}
