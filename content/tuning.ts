import { z } from 'zod';
import type { Mode, Phase, Ref } from '../src/model.ts';
import { BASE, COMMON } from './base.ts';
import { allFurniture, allNpcs } from './characters.ts';
import { modeById } from './modes.ts';
import published from './tuning.json' with { type: 'json' };
import type { Furniture, Move, Person } from './types.ts';

/** Tuned numbers by whom they belong to and which one it is. Whatever is not in here keeps its usual value. */
export type Numbers = Record<string, Record<string, number>>;
export interface Tuning {
  format: 'tuning';
  formatVersion: 1;
  name: string;
  numbers: Numbers;
}

/** One number that may be changed without touching the program. */
export interface Dial {
  key: string;
  group: string;
  name: string;
  unit: string;
  about?: string;
  least: number;
  most: number;
  step: number;
  /** Seldom needed; a form may fold it away. */
  rare?: boolean;
}
/** A dial together with the place in the content that it turns. */
interface Fitted extends Dial {
  read(): number;
  write(value: number): void;
  /** Has to be written again whenever this other one changes. */
  after?: string;
}

/** The mode in which everybody appears, so that there is something to turn for all of them. */
const EVERYTHING = modeById('babies');

/** Owners that are not a piece of furniture. */
export const SHARED = 'shared';
export const ADULT = 'adult';
export const BABY = 'baby';

/** Faster than this, a dash can no longer be followed by eye. */
const FASTEST_DASH = 20;
const DEGREES = 180 / Math.PI;
/** Takes off what computing with fractions leaves behind. */
const tidy = (v: number, digits = 6) => Number(v.toFixed(digits));

type Body = typeof BASE;
const BODY: Record<keyof Body, Omit<Dial, 'key'>> = {
  hp: { group: '身體', name: '血量', unit: '', least: 20, most: 400, step: 5 },
  speed: { group: '身體', name: '走路速度', unit: '公尺／秒', least: 0.5, most: 6, step: 0.1 },
  turn: { group: '身體', name: '轉身速度', unit: '', about: '越大轉得越快', rare: true, least: 2, most: 20, step: 0.5 },
  mass: { group: '身體', name: '重量', unit: '公斤', about: '越重越難推，也越不會被打飛', least: 15, most: 150, step: 5 },
  stepUp: { group: '身體', name: '一步跨得上多高', unit: '公尺', about: '樓梯一階最高 0.25，再低就上不了樓', rare: true, least: 0.25, most: 0.6, step: 0.05 },
  sight: { group: '視野', name: '看得到多遠', unit: '公尺', about: '超過「畫面範圍」的部分，畫面的上下會看不到', least: 2, most: 9, step: 0.25 },
  eye: { group: '視野', name: '眼睛高度', unit: '公尺', about: '越高，越能越過矮的東西看到後面', rare: true, least: 0.3, most: 2.2, step: 0.05 },
  safeFall: { group: '摔下來', name: '超過多高會暈', unit: '公尺', least: 0.3, most: 4, step: 0.1 },
  dizzySeconds: { group: '摔下來', name: '暈多久', unit: '秒', least: 0.5, most: 8, step: 0.25 },
};
const PHASES: Record<string, string> = { windup: '預備', active: '出招', recovery: '收招' };
const HITS: Record<string, string> = { hit: '', suck: '吸過來：', grind: '貼著磨：' };

function hitDials(hit: Record<string, any>, at: string, group: string, prefix: string): Fitted[] {
  const field = (key: string, dial: Omit<Dial, 'key' | 'group'>, usual = 0): Fitted => ({
    ...dial,
    name: prefix + dial.name,
    key: `${at}.${key}`,
    group,
    read: () => hit[key] ?? usual,
    write: (v) => (hit[key] = v),
  });
  const { area } = hit;
  const metres = { unit: '公尺', step: 0.05 };
  const place = (key: string, name: string, least: number, most: number, about?: string): Fitted => ({
    ...metres, ...(about && { about }), name: prefix + name, key: `${at}.${key}`, group, least, most, read: () => area[key], write: (v) => (area[key] = v),
  }); // prettier-ignore
  const angle = (read: () => number, write: (v: number) => void): Fitted => ({
    key: `${at}.angle`, group, name: `${prefix}攻擊角度`, unit: '度', about: '180 是正前方半圈，360 是整圈', least: 10, most: 360, step: 5, read, write,
  }); // prettier-ignore
  const shape: Fitted[] =
    area.kind === 'cone'
      ? [
          place('range', '攻擊距離', 0.3, 6, '從身體中心算起'),
          angle(() => tidy(2 * Math.acos(area.cosine) * DEGREES, 1), (v) => (area.cosine = Math.cos(v / 2 / DEGREES))),
        ] // prettier-ignore
      : area.kind === 'sweep'
        ? [
            place('length', '攻擊距離', 0.3, 5, '從身體中心算起'),
            angle(
              () => tidy((area.to - area.from) * DEGREES, 1),
              (v) => {
                const middle = (area.from + area.to) / 2;
                Object.assign(area, { from: middle - v / 2 / DEGREES, to: middle + v / 2 / DEGREES });
              },
            ),
            { ...place('half', '掃過去的粗細', 0.02, 0.5), rare: true },
          ]
        : [place('grow', '攻擊範圍', 0, 2, '從身體邊緣往外多遠')];
  return [
    ...shape,
    field('damage', { name: '傷害', unit: '', least: 0, most: 200, step: 1 }),
    // What a hit does not do yet is folded away, but can be given to it.
    field('knock', { name: '打飛的力道', unit: '', least: 0, most: 1500, step: 10, rare: !hit.knock }),
    field('pull', { name: '吸過來的力道', unit: '', least: 0, most: 1500, step: 10, rare: !hit.pull }),
    {
      ...field('again', { name: '隔多久再打中一次', unit: '秒', about: '0 是一次攻擊只打中同一個一次', least: 0, most: 3, step: 0.05, rare: !hit.again }),
      write: (v) => (v > 0 ? (hit.again = v) : delete hit.again),
    },
    field('reachUp', { name: '往上打得到多高', unit: '公尺', about: '站在低處打高處', least: 0, most: 3, step: 0.05, rare: true }, 0.25),
    field('reachDown', { name: '往下打得到多低', unit: '公尺', about: '站在高處打低處', least: 0, most: 3, step: 0.05, rare: true }, 0.25),
  ];
}

/** First what it does, then how long it takes. */
function moveDials(move: Move, slot: string, group: string): Fitted[] {
  const all = move.phases.flatMap((phase) => phaseDials(phase, `${slot}.${phase.name}`, group));
  const isTiming = (d: Fitted) => /\.(seconds|move|dash)$/.test(d.key);
  return [
    ...all.filter((d) => !isTiming(d)),
    ...all.filter(isTiming),
    { key: `${slot}.cooldown`, group, name: '冷卻', unit: '秒', about: '用完之後多久才能再用', least: 0, most: 30, step: 0.1, read: () => move.cooldown, write: (v) => (move.cooldown = v) },
  ]; // prettier-ignore
}

function phaseDials(phase: Phase, at: string, group: string): Fitted[] {
  const name = PHASES[phase.name] ?? phase.name;
  const list: Fitted[] = [
    { key: `${at}.seconds`, group, name: `${name}時間`, unit: '秒', ...(phase.name === 'windup' && { about: '越長，對方越有時間躲開' }), least: 0.05, most: 4, step: 0.05, read: () => phase.seconds, write: (v) => (phase.seconds = v) },
    { key: `${at}.move`, group, name: `${name}時走路速度`, unit: '%', rare: true, least: 0, most: 200, step: 5, read: () => tidy(phase.move * 100), write: (v) => (phase.move = v / 100) },
  ]; // prettier-ignore
  if (phase.dash !== undefined) {
    // Told as a distance: that stays the same when the time is changed.
    const distance = tidy(phase.dash * phase.seconds, 3);
    list.push({ key: `${at}.dash`, group, name: '往前衝多遠', unit: '公尺', least: 0, most: 6, step: 0.05, after: `${at}.seconds`, read: () => distance, write: (v) => (phase.dash = v / phase.seconds) }); // prettier-ignore
  }
  for (const ref of [...(phase.enter ?? []), ...(phase.each ?? [])]) list.push(...refDials(ref, at.split('.')[0]!, group));
  return list;
}

function refDials(ref: Ref, slot: string, group: string): Fitted[] {
  const params = ref.with as Record<string, any> | undefined;
  if (ref.use === 'attack.hit') return hitDials(params!, `${slot}.${ref.name ?? 'hit'}`, group, HITS[ref.name ?? 'hit'] ?? '');
  if (ref.use !== 'self.stepUp' || params?.to === undefined) return [];
  return [{ key: `${slot}.climb`, group, name: '跳得上多高', unit: '公尺', about: '流理台是 0.9', least: 0.25, most: 2, step: 0.05, read: () => params.to, write: (v) => (params.to = v) }]; // prettier-ignore
}

function furnitureDials(f: Furniture, shared: Body): Fitted[] {
  const body = (Object.keys(BODY) as (keyof Body)[]).map((key) => ({
    ...BODY[key],
    key,
    read: () => f.tune?.[key] ?? shared[key],
    write: (v: number) => (f.tune = { ...f.tune, [key]: v }),
  }));
  const { jump } = f;
  const jumping: Fitted[] = jump
    ? [
        { key: 'jump.height', group: '跳', name: '跳多高', unit: '公尺', about: '看起來的高度，不影響跳得上哪裡', least: 0, most: 1.5, step: 0.01, read: () => jump.height, write: (v) => (jump.height = v) },
        { key: 'jump.seconds', group: '跳', name: '跳多久', unit: '秒', least: 0.1, most: 2, step: 0.05, read: () => jump.seconds, write: (v) => (jump.seconds = v) },
        { key: 'jump.climb', group: '跳', name: '跳得上多高', unit: '公尺', about: '0 是跳不上任何東西；流理台是 0.9', least: 0, most: 2, step: 0.05, read: () => jump.climb ?? 0, write: (v) => (v > 0 ? (jump.climb = v) : delete jump.climb) },
      ] // prettier-ignore
    : [];
  return [...body, ...jumping, ...(f.attack ? moveDials(f.attack, 'attack', '攻擊') : []), ...(f.skill ? moveDials(f.skill, 'skill', '特殊攻擊') : [])];
}

interface Everything {
  shared: Body;
  common: typeof COMMON;
  furniture: Furniture[];
  people: Person[];
  mode: Mode;
}
const summonOf = (mode: Mode) => mode.triggers.flatMap((t) => t.do).find((ref) => ref.use === 'summon')?.with as Record<string, any> | undefined;

function sharedDials({ shared, common, mode }: Everything): Fitted[] {
  return [
    ...(Object.keys(BODY) as (keyof Body)[]).map((key) => ({ ...BODY[key], key, read: () => shared[key], write: (v: number) => (shared[key] = v) })),
    { key: 'hideSeconds', group: '全部傢俱一樣', name: '躲回去要多久', unit: '秒', least: 0.5, most: 10, step: 0.25, read: () => common.hideSeconds, write: (v) => (common.hideSeconds = v) },
    { key: 'doorSeconds', group: '全部傢俱一樣', name: '拉門要多久', unit: '秒', least: 0.3, most: 6, step: 0.1, read: () => common.doorSeconds, write: (v) => (common.doorSeconds = v) },
    { key: 'framed', group: '全部傢俱一樣', name: '畫面範圍', unit: '公尺', about: '自己的傢俱往上下看得到多遠，也就是鏡頭多高', least: 4, most: 9, step: 0.25, read: () => mode.framed, write: (v) => (mode.framed = v) },
  ]; // prettier-ignore
}
function personDials(p: Person, { mode }: Everything): Fitted[] {
  const list: Fitted[] = [
    { key: 'speed', group: '走動', name: p.id === BABY ? '爬的速度' : '跑步速度', unit: '公尺／秒', least: 0.2, most: 8, step: 0.1, read: () => p.speed, write: (v) => (p.speed = v) },
  ]; // prettier-ignore
  if (p.id !== ADULT) return list;
  const brain = p.person.brain.with as Record<string, number>;
  const summon = summonOf(mode);
  return [
    ...list,
    { key: 'comes', group: '被叫來', name: '碰到寶寶後多久進門', unit: '秒', least: 0.5, most: 15, step: 0.5, read: () => summon?.seconds ?? 2, write: (v) => summon && (summon.seconds = v) },
    { key: 'escape', group: '被叫來', name: '離寶寶多遠才逃得掉', unit: '公尺', about: '還要在大人看不到的地方躲好', least: 0, most: 10, step: 0.25, read: () => brain.escape!, write: (v) => { brain.escape = v; if (summon) summon.escape = v; } },
    { key: 'sight', group: '被叫來', name: '看得到多遠', unit: '公尺', least: 2, most: 15, step: 0.5, read: () => brain.sight!, write: (v) => (brain.sight = v) },
  ]; // prettier-ignore
}

function turn(dials: Fitted[], values: Record<string, number> = {}) {
  const usual = new Map(dials.map((d) => [d.key, d.read()]));
  for (const d of dials) if (d.key in values || (d.after && d.after in values)) d.write(values[d.key] ?? usual.get(d.key)!);
}

/** The whole content with some numbers changed. The files themselves stay as they are. */
export function tuned(numbers: Numbers, mode: Mode): Everything {
  const all: Everything = structuredClone({ shared: BASE, common: COMMON, furniture: allFurniture, people: allNpcs, mode });
  turn(sharedDials(all), numbers[SHARED]);
  for (const f of all.furniture) turn(furnitureDials(f, all.shared), numbers[f.id]);
  for (const p of all.people) turn(personDials(p, all), numbers[p.id]);
  return all;
}

export interface DialValue extends Dial {
  value: number;
  /** It has no value of its own and follows the one shared by all furniture. */
  follows: boolean;
}
function fit(owner: string, all: Everything): Fitted[] {
  if (owner === SHARED) return sharedDials(all);
  const f = all.furniture.find((x) => x.id === owner);
  if (f) return furnitureDials(f, all.shared);
  const p = all.people.find((x) => x.id === owner);
  return p ? personDials(p, all) : [];
}

const seldom = new Map<string, Set<string>>();
/** Judged by the files alone, so that nothing changes its place in a form while it is being turned. */
function rareOnes(owner: string): Set<string> {
  let keys = seldom.get(owner);
  if (!keys) {
    const dials = fit(owner, tuned({}, EVERYTHING));
    seldom.set(owner, (keys = new Set(dials.filter((d) => d.rare).map((d) => d.key))));
  }
  return keys;
}

/** Everything that can be tuned about one owner, with its value under `numbers`. */
export function dialsOf(owner: string, numbers: Numbers = {}): DialValue[] {
  const all = tuned(numbers, EVERYTHING);
  const own = all.furniture.find((x) => x.id === owner)?.tune;
  const isFurniture = all.furniture.some((x) => x.id === owner);
  const rares = rareOnes(owner);
  return fit(owner, all).map(({ key, group, name, unit, about, least, most, step, read }) => ({
    key,
    group,
    name,
    unit,
    least,
    most,
    step,
    ...(about && { about }),
    ...(rares.has(key) && { rare: true }),
    value: tidy(read()),
    follows: isFurniture && key in BODY && own?.[key as keyof Body] === undefined,
  }));
}
export const tuningOwners = () => [SHARED, ...allFurniture.map((f) => f.id), ...allNpcs.map((p) => p.id)];

const file = z.strictObject({
  format: z.literal('tuning'),
  formatVersion: z.literal(1),
  name: z.string().min(1).max(40),
  numbers: z.record(z.string().max(32), z.record(z.string().max(64), z.number())),
});
export const TUNING_BYTES = 65_536;

/** Every number that is unknown or out of its bounds. */
function wrongNumbers(numbers: Numbers): { owner: string; key: string; problem: string }[] {
  const wrong: { owner: string; key: string; problem: string }[] = [];
  const owners = tuningOwners();
  for (const [owner, values] of Object.entries(numbers)) {
    const dials = new Map((owners.includes(owner) ? dialsOf(owner) : []).map((d) => [d.key, d]));
    for (const [key, value] of Object.entries(values)) {
      const dial = dials.get(key);
      if (!dial) wrong.push({ owner, key, problem: 'unknown number' });
      else if (!(value >= dial.least && value <= dial.most)) wrong.push({ owner, key, problem: `must be from ${dial.least} to ${dial.most}` });
    }
    const now = new Map([...dials].map(([key, d]) => [key, values[key] ?? d.value]));
    for (const [key, distance] of now) {
      const seconds = now.get(key.replace(/dash$/, 'seconds'));
      if (key.endsWith('.dash') && distance / seconds! > FASTEST_DASH) wrong.push({ owner, key, problem: `faster than ${FASTEST_DASH} metres per second` });
    }
  }
  return wrong;
}

/** Reads a tuning that somebody brought. Anything unknown or out of bounds is a problem. */
export function readTuning(text: string): { tuning: Tuning; issues: [] } | { tuning: null; issues: string[] } {
  if (text.length > TUNING_BYTES) return { tuning: null, issues: [`the file is larger than ${TUNING_BYTES / 1024} KiB`] };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { tuning: null, issues: ['the file is not valid JSON'] };
  }
  const parsed = file.safeParse(json);
  if (!parsed.success) return { tuning: null, issues: parsed.error.issues.map((i) => `${i.path.join('.') || 'file'}: ${i.message}`) };
  const issues = wrongNumbers(parsed.data.numbers).map((w) => `${w.owner}.${w.key}: ${w.problem}`);
  return issues.length > 0 ? { tuning: null, issues } : { tuning: parsed.data, issues: [] };
}

/**
 * Reads the published numbers, which may be newer than the program: whatever this version does not know or does not
 * allow is passed over and listed in `skipped`. Null if it is no tuning at all.
 */
export function readPublished(text: string): { numbers: Numbers; skipped: string[] } | null {
  try {
    const { numbers } = file.loose().parse(JSON.parse(text));
    const wrong = wrongNumbers(numbers);
    for (const { owner, key } of wrong) delete numbers[owner]![key];
    return { numbers: withoutEmpty(numbers), skipped: wrong.map((w) => `${w.owner}.${w.key}: ${w.problem}`) };
  } catch {
    return null;
  }
}
const withoutEmpty = (numbers: Numbers): Numbers => Object.fromEntries(Object.entries(numbers).filter(([, values]) => Object.keys(values).length > 0));

/** The numbers without those that change nothing. */
export function onlyChanges(numbers: Numbers): Numbers {
  const kept: Numbers = {};
  for (const [owner, values] of Object.entries(numbers)) {
    // Whatever follows the shared numbers is compared with those as they are now.
    const usual = new Map(dialsOf(owner, owner === SHARED ? {} : { [SHARED]: numbers[SHARED] ?? {} }).map((d) => [d.key, d.value]));
    kept[owner] = Object.fromEntries(Object.entries(values).filter(([key, v]) => usual.get(key) !== v));
  }
  return withoutEmpty(kept);
}

/** The numbers that came with this version of the program. */
export const PUBLISHED = (published as Tuning).numbers;
