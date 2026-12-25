import type { Actor, Body } from '../src/model.ts';
import type { Snapshot } from './index.ts';

/** Own furniture as far as it has changed; null once it is broken for good. */
export type SlimBody = Partial<Omit<Body, 'actor'>> & { actor?: Partial<Actor> };
/** A snapshot without what is the same as in the one before. Lists of what has come and gone are left out when they are empty. */
export interface SlimSnapshot extends Partial<Omit<Snapshot, 't' | 'tick' | 'ack' | 'me'>> {
  t: 'snap';
  tick: number;
  ack: number;
  me?: SlimBody | null;
}

/** Only these stay the same between two snapshots unless somebody does something. */
const STEADY = ['spare', 'back', 'broke', 'debris', 'movers'] as const;

type Fields = Record<string, unknown>;
/** The fields of `now` that are not in `sent` as they are; `sent` is brought up to date. */
function changes(now: Fields, sent: Map<string, string>, prefix: string): Fields {
  const news: Fields = {};
  for (const [key, value] of Object.entries(now)) {
    const text = JSON.stringify(value);
    if (sent.get(prefix + key) === text) continue;
    sent.set(prefix + key, text);
    news[key] = value;
  }
  return news;
}

/** Remembers what one client has been told, and leaves that out. Messages must arrive in order, and all of them. */
export class Slimmer {
  private readonly sent = new Map<string, string>();

  slim({ t, tick, ack, me, on, off, ...rest }: Snapshot): SlimSnapshot {
    const news = changes(Object.fromEntries(STEADY.map((key) => [key, rest[key]])), this.sent, '');
    const slim: SlimSnapshot = { t, tick, ack, ...news, ...(on.length > 0 && { on }), ...(off.length > 0 && { off }) };
    if (!me) {
      if (this.sent.has('me.kind') || !this.sent.has('gone')) slim.me = null;
      for (const key of this.sent.keys()) if (key.startsWith('me.')) this.sent.delete(key);
      this.sent.set('gone', '');
      return slim;
    }
    this.sent.delete('gone');
    const { actor, ...body } = me;
    const own: SlimBody = changes(body, this.sent, 'me.');
    const doing = changes(actor as unknown as Fields, this.sent, 'me.actor.');
    if (Object.keys(doing).length > 0) own.actor = doing;
    if (Object.keys(own).length > 0) slim.me = own;
    return slim;
  }

  /** The client knows nothing any more, so everything is told again. */
  forget() {
    this.sent.clear();
  }
}

/** The other end: puts what has changed on top of what is known. One for every match, also when the same one is joined again. */
export class Filler {
  private known: Snapshot | null = null;

  fill({ me, on = [], off = [], ...rest }: SlimSnapshot): Snapshot {
    const known: Snapshot = { ...(this.known ?? { spare: 0, me: null, back: null, broke: 0, debris: [], movers: [] }), ...rest, on, off };
    if (me === null) known.me = null;
    else if (me) known.me = { ...known.me, ...me, actor: { ...known.me?.actor, ...me.actor } } as Body;
    this.known = known;
    return known;
  }
}
