import type { RandomState } from './random.ts';
import type { Placed } from './shapes.ts';

/** Refers to a registered behaviour by name. */
export interface Ref {
  use: string;
  with?: unknown;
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
}
/** A solid that slides, such as a door panel. `open` runs from 0 to 1. */
export interface Mover {
  id: string;
  homeX: number;
  homeY: number;
  travelX: number;
  travelY: number;
  open: number;
  /** Where the next pull goes. A pull that was cut short is continued, not reversed. */
  opening: boolean;
  /** The timed action that slides it. */
  action: string;
}

export interface RunningAction {
  id: string;
  phase: number;
  ticks: number;
  /** Direction it was started in. */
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
  revealedTick: number;
  action: RunningAction | null;
  cooldowns: Record<string, number>;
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
/** Any piece of furniture. Hidden players and decoys are the same thing except for `actor`. */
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
  actor: Actor | null;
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
export type WorldEvent =
  | { type: 'hit'; by: number; to: number; damage: number }
  | { type: 'interrupted'; body: number; action: string; reason: string }
  | { type: 'landed'; body: number; height: number }
  | { type: 'eliminated'; body: number; by: number | null; cause: string };
export interface Damage {
  to: number;
  by: number;
  amount: number;
  cause: string;
}
/** Everything that changes during a match. Plain data: a JSON copy continues identically. */
export interface World {
  tick: number;
  hz: number;
  solids: Solid[];
  movers: Mover[];
  bodies: Body[];
  debris: Debris[];
  damage: Damage[];
  events: WorldEvent[];
  random: Record<string, RandomState>;
  /** Eliminated bodies, first out first; those out in the same tick share an entry. */
  out: number[][];
  winners: number[] | null;
}

export type Slot = 'attack' | 'skill' | 'jump' | 'hide' | 'use';
export interface Intent {
  /** -1, 0 or 1 on each axis; anything between is allowed. */
  mx: number;
  my: number;
  press?: Slot;
}

export interface Phase {
  name: string;
  seconds: number;
  /** Multiplies walking speed. */
  move: number;
  /** Metres per second in the direction the action was started. */
  dash?: number;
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
  /** Eye height above its own feet. */
  eye: number;
  slots: Partial<Record<Slot, string>>;
  /** Falling further than `safe` metres forces `action` on a player's furniture. */
  fall: { safe: number; action: string };
}
export interface Mode {
  id: string;
  players: [min: number, max: number];
  /** Players' furniture and decoys together. */
  furniture: number;
  sightRadius: number;
  hurtReveals: boolean;
  victory: Ref;
}
