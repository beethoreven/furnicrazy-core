import type { ActionDef, Kind } from '../src/model.ts';
import type { SceneObject } from '../src/scene/format.ts';

// ---- looks: plain data, drawn by whoever has a screen. Metres; origin on the floor in the middle; front = +z; y up.
export type V3 = readonly [number, number, number];
export type Shape =
  /** `top` pulls the upper face in on the left, right, back and front, which makes a side visible from straight above. */
  | { kind: 'box'; size: V3; r?: number; top?: readonly [number, number, number, number] }
  | { kind: 'cyl'; r: number; rTop?: number; h: number; bevel?: number }
  | { kind: 'ball'; size: V3 }
  | { kind: 'tube'; path: readonly V3[]; r: number }
  | { kind: 'lathe'; profile: readonly (readonly [number, number])[] };
export interface Part {
  shape: Shape;
  /** Name of a colour of the model. */
  paint: string;
  /** Middle of the underside. */
  at?: V3;
  /** Degrees. */
  rot?: V3;
  joint?: string;
  /** Adds a mirrored copy, on the named joint if there is one. */
  mirrorX?: string | true;
  outline?: false;
}
export interface Model {
  colours: Record<string, string>;
  joints?: Record<string, { pivot: V3; parent?: string }>;
  parts: readonly Part[];
  sockets?: { tell?: { at: V3; size: number; gap: number } };
  motions?: Record<string, MotionRef>;
}
export type Ease = 'linear' | 'in' | 'out' | 'inOut' | 'back' | 'hold';
/** `long` stretches a joint to the front, from its pivot on. */
export type Channel = 'x' | 'y' | 'z' | 'rx' | 'ry' | 'rz' | 'squash' | 'scale' | 'long';
export type Track =
  /** With `of`, values are shares of how far the attack goes beyond the body, so that the picture keeps to numbers that were tuned. */
  | { on: string; ch: Channel; of?: 'reach'; keys: readonly (readonly [at: number, value: number, ease?: Ease])[] }
  | { on: string; ch: Channel; wave: { amp: number; per: number; phase?: number; abs?: boolean; bias?: number } };
/** `action` runs on phases (0-1 the first, 1-2 the second, ...), `stride` on metres walked, `time` on seconds. */
export interface Clip {
  clock: 'action' | 'stride' | 'time';
  tracks: readonly Track[];
}
export interface MotionRef {
  clip: string;
  amp?: number;
  /** Name of a mark that hovers above meanwhile. */
  mark?: string;
  /** Name of a sound that it begins with, and seconds after which that is heard again. */
  sound?: string;
  every?: number;
}

/** Whatever players read is there in Chinese; `en` holds the same fields in English. */
export interface Character {
  id: string;
  name: string;
  /** Metres, seen from its own front. */
  size: { width: number; depth: number; height: number };
  model: Model;
  clips?: Record<string, Clip>;
}
/** Somebody who lives in the house, complete in one file. */
export interface Person extends Character {
  /** Metres per second; or, for whoever is to be slower or faster than furniture whatever that is tuned to, a share of its speed. */
  speed: number | { share: number };
  person: NonNullable<Kind['npc']>;
}
/** The part of an action that a piece of furniture decides; the rest is the same for all. */
export interface Move extends Pick<ActionDef, 'phases' | 'cooldown'> {
  /** What it does, in a few words for whoever chooses furniture. */
  about: string;
  en: { about: string };
}

/** One piece of furniture, complete in one file. Leave out what is not made yet and keep `ready` false until it may be played. */
export interface Furniture extends Character {
  en: { name: string };
  ready: boolean;
  attack?: Move;
  skill?: Move;
}

/** A coloured rectangle on top, in fractions of the object's length and depth. */
export type Patch = [along0: number, across0: number, along1: number, across1: number, colour: string, lift?: number];
/** A fixed part of a house, complete in one file. */
export interface FixedObject {
  name: string;
  en: { name: string };
  rules: SceneObject;
  colours: [top: string, side: string];
  patches?: Patch[];
  /** Drawn instead of a plain block. No larger than what others bump into; its front is the front of the object. */
  model?: Model;
}
