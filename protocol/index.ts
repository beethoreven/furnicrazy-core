import { z } from 'zod';
import type { Numbers } from '../content/tuning.ts';
import type { Body } from '../src/model.ts';
import type { SceneFile } from '../src/scene/format.ts';

/** Raised whenever a client and a server of different versions could misunderstand each other. */
export const PROTOCOL = 3;
export const CORE_VERSION = '0.3.0';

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
export const HOUSE_BYTES = 262_144;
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
  z.strictObject({ t: z.literal('setting'), id: kind, value: z.union([z.number(), z.string().max(32)]) }),
  z.strictObject({ t: z.literal('start') }),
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

export interface LobbyPlayer {
  id: number;
  name: string;
  ready: boolean;
  host: boolean;
  here: boolean;
}
/** `id` belongs to one viewer and is replaced once the thing has been out of that viewer's sight. */
export interface WireBody {
  id: number;
  kind: string;
  x: number;
  y: number;
  z: number;
  facing: number;
  struck?: number;
  alive?: { since: number; moving: boolean; action?: { id: string; phase: number; progress: number } };
}
export interface WireDebris {
  kind: string;
  x: number;
  y: number;
  z: number;
  facing: number;
}
export interface Snapshot {
  t: 'snap';
  tick: number;
  /** Last input that is contained in `me`. */
  ack: number;
  /** How many inputs always wait on the server: 0 or 1 is right, more is needless delay, -1 is too few. */
  spare: number;
  /** The receiver's own furniture in full, or null once it is broken. */
  me: Body | null;
  /** New in sight or changed since the last snapshot; complete records. */
  on: WireBody[];
  /** No longer in sight. */
  off: number[];
  /** Everything of these that is in sight. */
  debris: WireDebris[];
  /** `opening`: which way a pull goes on. */
  movers: [id: string, open: number, opening: boolean][];
}
/** `idle`: nobody had done anything for long, and others needed the room. */
export type Farewell = 'full' | 'unknown_room' | 'started' | 'replaced' | 'restarting' | 'version' | 'bad' | 'busy' | 'idle';
export type ServerMessage =
  | { t: 'welcome'; room: string; seat: string; you: number }
  | {
      t: 'room';
      phase: 'lobby' | 'match' | 'results';
      players: LobbyPlayer[];
      settings: Record<string, number | string>;
      pick: string;
      ownHouse: string | null;
      /** Name of the tuned numbers that the host brought. */
      ownNumbers: string | null;
    }
  /** Everything a client needs to run the same rules. */
  | { t: 'start'; scene: SceneFile; mode: string; seconds: number | null; numbers: Numbers; hz: number; ticksPerSnapshot: number }
  | Snapshot
  /** Somebody's furniture broke. */
  | { t: 'out'; player: number; left: number }
  | { t: 'over'; places: { player: number; name: string; kind: string; place: number }[] }
  | { t: 'chat'; from: string; text: string; dead: boolean }
  | { t: 'bye'; why: Farewell };
