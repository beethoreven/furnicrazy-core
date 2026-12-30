import { z } from 'zod';
import type { Numbers } from '../content/tuning.ts';
import type { Body } from '../src/model.ts';
import type { SceneFile } from '../src/scene/format.ts';
import type { SlimSnapshot } from './snapshots.ts';

export * from './snapshots.ts';

/** Raised whenever a client and a server of different versions could misunderstand each other. */
export const PROTOCOL = 11;
export const CORE_VERSION = '2.3.0';

export const LIMITS = {
  messageBytes: 4096,
  /** Inputs come once per tick; the rest is lobby traffic. */
  messagesPerSecond: 60,
  nameLength: 12,
  chatLength: 80,
  chatBurst: 5,
  chatSecondsPerMessage: 1.5,
};
/** Largest house file a player may bring. */
export const HOUSE_BYTES = 131_072;
export const ROOM_CODE = /^[A-HJKMNP-Z2-9]{5}$/;

const kind = z.string().regex(/^[a-z][a-z0-9_]{0,31}$/);
const axis = z.number().min(-1).max(1);

export const clientMessage = z.discriminatedUnion('t', [
  /** First message. Without `room` a new room is made; `seat` takes back a place after a reload. */
  z.strictObject({
    t: z.literal('hello'),
    protocol: z.number().int(),
    core: z.string().max(20),
    name: z.string().max(40),
    room: z.string().regex(ROOM_CODE).optional(),
    seat: z.string().max(64).optional(),
  }),
  z.strictObject({ t: z.literal('pick'), kind }),
  z.strictObject({ t: z.literal('ready'), on: z.boolean() }),
  z.strictObject({ t: z.literal('setting'), id: kind, value: z.string().max(32) }),
  /** Puts a computer player into an empty slot, or takes one away. */
  z.strictObject({ t: z.literal('slot'), at: z.number().int().nonnegative(), computer: z.boolean() }),
  /** Asks somebody to leave the room, who cannot come back with the link they have. */
  z.strictObject({ t: z.literal('remove'), player: z.number().int().nonnegative() }),
  z.strictObject({ t: z.literal('start') }),
  /** The host does not want to wait for a turn any longer. */
  z.strictObject({ t: z.literal('stay') }),
  z.strictObject({ t: z.literal('lobby') }),
  /** Leaves for good, not to be mistaken for a lost connection. */
  z.strictObject({ t: z.literal('leave') }),
  z.strictObject({ t: z.literal('chat'), text: z.string().max(400) }),
  z.strictObject({
    t: z.literal('in'),
    seq: z.number().int().nonnegative(),
    mx: axis,
    my: axis,
    press: z.enum(['attack', 'skill', 'jump', 'hide']).optional(),
    use: z.boolean().optional(),
  }),
]);
export type ClientMessage = z.infer<typeof clientMessage>;

/** Somebody in one of the slots of a room; slots that are not mentioned are empty. */
export interface LobbyPlayer {
  id: number;
  slot: number;
  /** Played by the server. */
  computer: boolean;
  /** Of a computer only its number, as everybody reads the rest in their own language. */
  name: string;
  ready: boolean;
  host: boolean;
  here: boolean;
}
/** Furniture, people and things that were thrown. `id` belongs to one viewer and is replaced once the thing has been out of that viewer's sight. */
export interface WireBody {
  id: number;
  kind: string;
  x: number;
  y: number;
  z: number;
  facing: number;
  /** Ticks, like `since` and `from`: how long ago that is changes all the time, when it was does not. */
  struck?: number;
  safe?: true;
  alive?: { since: number; moving: boolean; action?: { id: string; phase: number; from: number } };
}
export interface WireDebris {
  kind: string;
  x: number;
  y: number;
  z: number;
  facing: number;
}
/** What a client knows after a message. What is sent leaves out whatever is still the same. */
export interface Snapshot {
  t: 'snap';
  tick: number;
  /** Last input that is contained in `me`. */
  ack: number;
  /** How many inputs always wait on the server: 0 or 1 is right, more is needless delay, -1 is too few. */
  spare: number;
  /** The receiver's own furniture in full, or null once it is broken for good. */
  me: Body | null;
  /** Seconds until it is repaired. Until then `me` is what it was when it broke, and what is in sight is what is seen from there. */
  back: number | null;
  /** How many opponents the receiver has broken so far. */
  broke: number;
  /** New in sight or changed since the last snapshot; complete records. */
  on: WireBody[];
  /** No longer in sight. */
  off: number[];
  /** Everything of these that is in sight. */
  debris: WireDebris[];
  /** `opening`: which way a pull goes on. */
  movers: [id: string, open: number, opening: boolean][];
}
/** How somebody did in a match, best first. The same number of points is the same place. */
export interface Place {
  player: number;
  computer: boolean;
  /** Of a computer only its number. */
  name: string;
  kind: string;
  place: number;
  points: number;
  /** Opponents broken. */
  broke: number;
  survived: boolean;
  /** Never broken, where that is worth points. */
  unbroken: boolean;
}
/**
 * `full`: the room. `busy`: the whole server. `removed`: by the host. `idle`: did nothing in a lobby for long, and somebody
 * else needed the place. `used_up`: nobody can play until midnight UTC.
 */
export type Farewell = 'full' | 'removed' | 'unknown_room' | 'started' | 'replaced' | 'restarting' | 'version' | 'bad' | 'busy' | 'idle' | 'used_up';
/** What the server tells a page before it connects. `closed`: why nobody can come in now. */
export interface ServerVersion {
  core: string;
  protocol: number;
  closed?: Farewell;
}
/**
 * What the server has to say to a room. Players of one room may read different languages, so it is put into words by each page.
 * `removed`: the host has asked `name` to leave, and the room has another code. `no_floor`: the house does not hold all the
 * furniture. `not_begun`: the match did not begin for another reason. `used_up`: no more matches until midnight UTC.
 * `too_slow`: the house that somebody has brought takes so much work that the match goes slower.
 */
export type News = { id: 'removed'; name: string; room: string } | { id: 'no_floor' } | { id: 'not_begun' } | { id: 'used_up' } | { id: 'too_slow' };
export type ServerMessage =
  /** Comes again when the room gets another code. */
  | { t: 'welcome'; room: string; seat: string; you: number }
  | {
      t: 'room';
      phase: 'lobby' | 'match' | 'results';
      players: LobbyPlayer[];
      settings: Record<string, string>;
      pick: string;
      ownHouse: string | null;
      /** Name of the tuned numbers that the host brought. */
      ownNumbers: string | null;
      /** The host wants to start, but as many matches as possible are being played: it begins by itself as soon as one is over. */
      waiting: boolean;
    }
  /** Comes in a room while there is nothing else to tell, so that a page notices when nothing reaches it any more. */
  | { t: 'here' }
  /** Once a second while a room waits. `ahead`: rooms that come first. `seconds`: how long it takes at most. */
  | { t: 'queue'; ahead: number; seconds: number }
  /** Once a second in a match without a limit while other rooms wait: how long it may still last. Null once none waits any more. */
  | { t: 'limit'; seconds: number | null }
  /** Everything a client needs to run the same rules. `left`: how many players are not out, for whoever comes back into a match. */
  | { t: 'start'; scene: SceneFile; mode: string; seconds: number | null; numbers: Numbers; hz: number; ticksPerSnapshot: number; left: number }
  | SlimSnapshot
  /** Somebody's furniture broke. `yours`: it counts for the receiver, which is told to nobody else. */
  | { t: 'out'; player: number; left: number; yours: boolean }
  | { t: 'over'; places: Place[] }
  | { t: 'chat'; from: string; text: string; dead: boolean }
  | { t: 'news'; news: News }
  | { t: 'bye'; why: Farewell };
