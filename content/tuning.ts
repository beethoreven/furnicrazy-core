import { z } from 'zod';
import type { ThrowParams } from '../src/effects.ts';
import { TOP_SPEED } from '../src/ground.ts';
import { TICKS_PER_SECOND } from '../src/match.ts';
import type { Mode, Phase, Ref } from '../src/model.ts';
import { BASE, type Abilities } from './base.ts';
import { allFurniture, allNpcs } from './characters.ts';
import { extras, modeWith } from './modes.ts';
import { breeds } from './npc/dogs.ts';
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
  /** A smaller heading within the group. */
  part?: string;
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
  /** Whether it is the number shared by all furniture, for want of one of its own. */
  follows?(): boolean;
  /** Has to be written again whenever this other one changes. */
  after?: string;
}

/** Everybody appears in it, so that there is something to turn for all of them. */
const EVERYTHING = modeWith(extras.map((e) => e.id));

/** Owners that are not a piece of furniture. */
export const SHARED = 'shared';
export const ADULT = 'adult';
export const BABY = 'baby';
/** All breeds together: they only look different. */
export const DOG = 'dog';
export const folk = [
  { id: BABY, name: '寶寶', kinds: [BABY] },
  { id: ADULT, name: '大人', kinds: [ADULT] },
  { id: DOG, name: '狗', kinds: breeds.map((b) => b.id) },
];

const DEGREES = 180 / Math.PI;
/**
 * A shove gives something of 40 kilograms a speed of a fortieth of its force, and loses six times that speed in a second:
 * divided by this, a shove is the metres it sends ordinary furniture, and a steady pull the metres per second it draws it in.
 */
const FORCE = BASE.mass * 6;
/** Times are played in whole ticks. */
export const played = (seconds: number) => Math.max(1, Math.round(seconds * TICKS_PER_SECOND)) / TICKS_PER_SECOND;
/** Takes off what computing with fractions leaves behind. */
const tidy = (v: number, digits = 6) => Number(v.toFixed(digits));

/** The group of what all furniture can do. Every piece has every one of these, in this order. */
export const COMMON = '共通能力';
const ABILITIES: Record<keyof Abilities, Omit<Dial, 'key' | 'group'> & { part: string; key?: string }> = {
  speed: { part: '移動', name: '走路速度', unit: '公尺／秒', least: 0.5, most: 6, step: 0.1 },
  turn: { part: '移動', name: '轉身速度', unit: '度／秒', about: '換方向走的時候，正面多快轉過去', least: 120, most: 2160, step: 20 },
  stepUp: { part: '移動', name: '一步跨得上多高', unit: '公尺', about: '樓梯一階最高 0.25，再低就上不了樓', least: 0.25, most: 0.6, step: 0.05 },
  jumpHeight: { key: 'jump.height', part: '跳', name: '跳躍高度', unit: '公尺', about: '看起來的高度，不影響跳得上哪裡', least: 0, most: 1.5, step: 0.01 },
  jumpClimb: { key: 'jump.climb', part: '跳', name: '跳得上多高', unit: '公尺', about: '0 是跳不上任何東西；流理台是 0.9', least: 0, most: 2, step: 0.05 },
  jumpSeconds: { key: 'jump.seconds', part: '跳', name: '跳躍時間', unit: '秒', least: 0.1, most: 2, step: 0.05 },
  hideSeconds: { part: '躲藏和拉門', name: '躲回去要多久', unit: '秒', least: 0.5, most: 10, step: 0.1 },
  doorSeconds: { part: '躲藏和拉門', name: '拉門要多久', unit: '秒', about: '一直按住，從關著到全開', least: 0.3, most: 10, step: 0.1 },
  sight: { part: '視野', name: '視野範圍', unit: '公尺', about: '看得到多遠。超過「畫面範圍」的部分，畫面的上下會看不到', least: 2, most: 9, step: 0.25 },
  eye: { part: '視野', name: '眼睛高度', unit: '公尺', about: '越高，越能越過矮的東西看到後面', least: 0.3, most: 2.2, step: 0.05 },
  safeFall: { part: '摔下來', name: '超過多高會暈', unit: '公尺', about: '流理台高 0.9，二樓高 2.6', least: 0.3, most: 4, step: 0.1 },
  dizzySeconds: { part: '摔下來', name: '暈多久', unit: '秒', least: 0.5, most: 8, step: 0.25 },
  hp: { part: '身體', name: '血量', unit: '', about: '1 是打中一下就壞', least: 1, most: 400, step: 1 },
  mass: { part: '身體', name: '重量', unit: '公斤', about: '越重越難推，被打飛也滑得越近', least: 15, most: 150, step: 5 },
};
const NAMES = Object.keys(ABILITIES) as (keyof Abilities)[];
/** How a number is told, where that is not how the rules keep it. */
const TOLD: Partial<Record<keyof Abilities, number>> = { turn: DEGREES };
const told = (name: keyof Abilities, value: number) => (TOLD[name] ? Math.round(value * TOLD[name]) : value);
const kept = (name: keyof Abilities, value: number) => value / (TOLD[name] ?? 1);
const abilityDials = (read: (name: keyof Abilities) => number, write: (name: keyof Abilities, value: number) => void): Fitted[] =>
  NAMES.map((name) => ({
    key: name,
    ...ABILITIES[name],
    group: COMMON,
    read: () => told(name, read(name)),
    write: (v) => write(name, kept(name, v)),
  }));

/** What a phase of an action is called, how long it takes, and what is so while it lasts. */
const PHASES: Record<string, [name: string, time: string, during: string]> = {
  windup: ['預備', '預備時間', '預備時'],
  active: ['出招', '出招時間', '出招時'],
  recovery: ['收招', '收招時間', '收招時'],
  poke: ['伸出去', '伸出去多久', '伸出去時'],
  vacuuming: ['吸', '吸多久', '吸的時候'],
  air: ['在空中', '在空中多久', '在空中時'],
  land: ['落地', '落地震多久', '落地時'],
  flap: ['開門', '門開多久', '開門時'],
  throwing: ['丟', '丟多久', '丟的時候'],
  ram: ['衝', '衝多久', '衝的時候'],
  under: ['鑽', '可以鑽多久', '鑽的時候'],
};
export const phaseName = (phase: string) => PHASES[phase]?.[0] ?? phase;
/** What the hits of an action are called where there is more than one, or where it needs saying. */
const HITS: Record<string, string> = { suck: '吸過來', grind: '吸到嘴邊' };
const STRIKES = '範圍和傷害';
const MOVES = '動作';
const TIMING = '時間';

const METRES = { unit: '公尺', step: 0.05 };
type Bare = Omit<Dial, 'key' | 'group' | 'part'>;
/** What it does to somebody, wherever that comes from. */
const BLOW: Record<'damage' | 'knock' | 'reachUp' | 'reachDown', Bare> = {
  damage: { name: '傷害', unit: '', least: 0, most: 100, step: 1 },
  knock: { ...METRES, name: '打飛多遠', about: `${BASE.mass} 公斤的傢俱會滑這麼遠，越重滑得越近`, least: 0, most: 1.6 },
  reachUp: { ...METRES, name: '往上打得到多高', about: '站在低處打高處', least: 0, most: 3 },
  reachDown: { ...METRES, name: '往下打得到多低', about: '站在高處打低處', least: 0, most: 3 },
};

/** Dials for the fields of `params` under a name, a group and a heading. */
function fields(params: Record<string, any>, at: string, group: string, part: string) {
  const plain = (key: string, dial: Bare, usual = 0): Fitted => ({ ...dial, group, part, key: `${at}.${key}`, read: () => params[key] ?? usual, write: (v) => (params[key] = v) });
  /** Kept as the force that the rules use. */
  const force = (key: string, dial: Bare): Fitted => ({ ...plain(key, dial), read: () => tidy((params[key] ?? 0) / FORCE, 3), write: (v) => (params[key] = v * FORCE) });
  return {
    plain,
    force,
    blow: [plain('damage', BLOW.damage), force('knock', BLOW.knock)],
    levels: [plain('reachUp', BLOW.reachUp, 0.25), plain('reachDown', BLOW.reachDown, 0.25)],
  };
} // prettier-ignore

/** What a hit does not do yet is folded away, but can be given to it. */
const spare = (dial: Fitted): Fitted => (dial.read() === 0 ? { ...dial, rare: true } : dial);

function areaDials(area: Record<string, any>, at: string, group: string, part: string): Fitted[] {
  const place = (key: string, name: string, least: number, most: number, about?: string): Fitted => ({
    ...METRES, ...(about && { about }), group, part, name, key: `${at}.${key}`, least, most, read: () => area[key], write: (v) => (area[key] = v),
  }); // prettier-ignore
  const angle = (read: () => number, write: (v: number) => void): Fitted => ({
    key: `${at}.angle`, group, part, name: '攻擊角度', unit: '度', about: '攻擊範圍的寬窄。180 是正前方半圈，360 是整圈', least: 10, most: 360, step: 5, read, write,
  }); // prettier-ignore
  switch (area.kind) {
    case 'cone':
      return [
        place('range', '攻擊距離', 0.3, 6, '從身體中心算起'),
        angle(() => tidy(2 * Math.acos(area.cosine) * DEGREES, 1), (v) => (area.cosine = Math.cos(v / 2 / DEGREES))),
      ]; // prettier-ignore
    case 'sweep':
      return [
        place('length', '攻擊距離', 0.3, 5, '從身體中心算起'),
        angle(
          () => tidy((area.to - area.from) * DEGREES, 1),
          (v) => {
            const middle = (area.from + area.to) / 2;
            Object.assign(area, { from: middle - v / 2 / DEGREES, to: middle + v / 2 / DEGREES });
          },
        ),
        { ...place('half', '掃過去的粗細', 0.02, 0.5), step: 0.01 },
      ];
    case 'thrust':
      return [
        place('reach', '攻擊距離', 0.1, 4, '從身體前緣算起，伸出去多遠'),
        { ...place('half', '戳到的寬度', 0.04, 1.5, '整個有多寬'), read: () => tidy(area.half * 2), write: (v) => (area.half = v / 2) },
      ];
    default:
      return [place('grow', '攻擊範圍', 0, 3, '從身體邊緣往外多遠')];
  }
}

function hitDials(hit: Record<string, any>, at: string, group: string, part: string): Fitted[] {
  const { plain, force, blow, levels } = fields(hit, at, group, part);
  return [
    ...areaDials(hit.area, at, group, part),
    blow[0]!,
    spare(blow[1]!),
    spare(force('pull', { name: '吸過來多快', unit: '公尺／秒', about: '比對方走路快，被吸住就走不掉', least: 0, most: 4, step: 0.05 })),
    spare({
      ...plain('again', { name: '隔多久再打中一次', unit: '秒', about: '0 是一次攻擊只打中同一個一次', least: 0, most: 3, step: 0.05 }),
      write: (v) => (v > 0 ? (hit.again = v) : delete hit.again),
    }),
    ...levels,
  ];
}

/** How long throwing takes follows from how many there are and how fast one comes after the other. */
function throwDials(params: ThrowParams, phase: Phase, at: string, group: string): Fitted[] {
  const part = '丟出去的東西';
  const { plain, blow, levels } = fields(params, at, group, part);
  let every = tidy(phase.seconds / params.count, 3);
  const retime = () => (phase.seconds = every * params.count);
  return [
    { ...plain('count', { name: '丟幾件', unit: '件', about: '衣服、褲子、內褲輪流', least: 1, most: 9, step: 1 }), write: (v) => { params.count = Math.round(v); retime(); } },
    { key: `${at}.every`, group, part, name: '隔多久丟一件', unit: '秒', least: 0.05, most: 2, step: 0.05, read: () => every, write: (v) => { every = v; retime(); } },
    plain('far', { ...METRES, name: '飛多遠', about: '撞到牆或打中人就停', least: 0.3, most: 12 }),
    plain('speed', { name: '飛多快', unit: '公尺／秒', about: '傢俱走路是 2.6', least: 1, most: 20, step: 0.5 }),
    { ...plain('spread', { name: '散開的角度', unit: '度', about: '最左邊和最右邊那兩件差多少。0 是全部往正前方', least: 0, most: 360, step: 5 }), read: () => tidy(params.spread * DEGREES, 1), write: (v) => (params.spread = v / DEGREES) },
    { ...plain('size', { ...METRES, name: '衣服多大', about: '多寬才算碰到', least: 0.1, most: 1.5 }), read: () => tidy(params.size * 2), write: (v) => (params.size = v / 2) },
    ...blow,
    ...levels,
    plain('stays', { name: '掉在地上多久才消失', unit: '秒', least: 0, most: 30, step: 0.5 }),
  ]; // prettier-ignore
}

/** First what it does to others, then what the furniture itself does, then how long it all takes. */
function moveDials(move: Move, slot: string, group: string): Fitted[] {
  const all = move.phases.flatMap((phase) => phaseDials(phase, `${slot}.${phase.name}`, slot, group));
  const part = (name: string) => all.filter((d) => d.part === name);
  return [
    ...all.filter((d) => d.part !== MOVES && d.part !== TIMING),
    ...part(MOVES),
    ...part(TIMING),
    { key: `${slot}.cooldown`, group, part: TIMING, name: '冷卻', unit: '秒', about: '用完之後多久才能再用', least: 0, most: 20, step: 0.25, read: () => move.cooldown, write: (v) => (move.cooldown = v) },
  ]; // prettier-ignore
}

function phaseDials(phase: Phase, at: string, slot: string, group: string): Fitted[] {
  const [, time, during] = PHASES[phase.name] ?? [phase.name, phase.name, phase.name];
  const refs = [...(phase.enter ?? []), ...(phase.each ?? []), ...(phase.exit ?? [])];
  const isThrowing = refs.some((ref) => ref.use === 'attack.throw');
  const share = (key: 'move' | 'aim' | 'rush', dial: Pick<Dial, 'name' | 'about' | 'most'>): Fitted => ({
    key: `${at}.${key}`, group, part: MOVES, unit: '%', least: 0, step: 5, ...dial, read: () => tidy(phase[key]! * 100), write: (v) => (phase[key] = v / 100),
  }); // prettier-ignore
  const list: Fitted[] = [];
  if (!isThrowing) list.push({ key: `${at}.seconds`, group, part: TIMING, name: time, unit: '秒', ...(phase.name === 'windup' && { about: '越長，對方越有時間躲開' }), least: phase.name === 'windup' ? 0.1 : 0.05, most: 10, step: 0.05, read: () => phase.seconds, write: (v) => (phase.seconds = v) }); // prettier-ignore
  if (phase.dash === undefined) list.push(share('move', { name: `${during}走路速度`, about: '100 是平常的速度，0 是站著不動', most: 300 }));
  else {
    // Told as a distance: that stays the same when the time is changed.
    const distance = tidy(phase.dash * played(phase.seconds), 3);
    list.push({ ...METRES, key: `${at}.dash`, group, part: MOVES, name: '往前衝多遠', about: '攻擊距離大多由它決定', least: 0, most: 8, after: `${at}.seconds`, read: () => distance, write: (v) => (phase.dash = v / played(phase.seconds)) }); // prettier-ignore
  }
  if (phase.rush !== undefined) list.push(share('rush', { name: '越衝越快', about: '0 是一直一樣快，100 是從停著開始加速', most: 100 }));
  if (phase.aim !== undefined) list.push(share('aim', { name: `${during}轉身速度`, about: '100 是平常的速度，0 是不能轉', most: 300 }));
  for (const ref of refs) list.push(...refDials(ref, phase, slot, group));
  return list;
}

function refDials(ref: Ref, phase: Phase, slot: string, group: string): Fitted[] {
  const params = ref.with as Record<string, any> | undefined;
  // A single hit belongs to its action, and one of several has a name of its own.
  const at = `${slot}.${ref.name ?? (phase.name === 'land' ? 'land' : 'hit')}`;
  if (ref.use === 'attack.hit') return hitDials(params!, at, group, HITS[ref.name ?? ''] ?? ref.name ?? STRIKES);
  if (ref.use === 'attack.throw') return throwDials(params as ThrowParams, phase, `${slot}.throw`, group);
  if (ref.use !== 'self.stepUp' || params?.to === undefined) return [];
  return [{ ...METRES, key: `${slot}.climb`, group, part: MOVES, name: '跳得上多高', about: '流理台是 0.9', least: 0.25, most: 2, read: () => params.to, write: (v) => (params.to = v) }]; // prettier-ignore
}

/** A piece of furniture with the abilities in which it differs from the others. */
export interface Tuned extends Furniture {
  own: Partial<Abilities>;
}
function furnitureDials(f: Tuned, shared: Abilities): Fitted[] {
  const abilities = abilityDials(
    (name) => f.own[name] ?? shared[name],
    (name, v) => (f.own[name] = v),
  ).map((d, i) => ({ ...d, follows: () => f.own[NAMES[i]!] === undefined }));
  return [...abilities, ...(f.attack ? moveDials(f.attack, 'attack', '攻擊') : []), ...(f.skill ? moveDials(f.skill, 'skill', '特殊攻擊') : [])];
}

interface Everything {
  shared: Abilities;
  furniture: Tuned[];
  people: Person[];
  mode: Mode;
}
/** The parameters of what follows when somebody is touched, if the mode has it. */
const reactionOf = (mode: Mode, use: string) => mode.triggers.flatMap((t) => t.do).find((ref) => ref.use === use)?.with as Record<string, any> | undefined;

function sharedDials({ shared, mode }: Everything): Fitted[] {
  return [
    ...abilityDials(
      (name) => shared[name],
      (name, v) => (shared[name] = v),
    ),
    { key: 'framed', group: COMMON, part: '全部傢俱一樣', name: '畫面範圍', unit: '公尺', about: '自己的傢俱往上下看得到多遠', least: 4, most: 9, step: 0.25, read: () => mode.framed, write: (v) => (mode.framed = v) },
    { key: 'repair.after', group: COMMON, part: '傢俱維修', name: '壞掉後多久復活', unit: '秒', least: 0.5, most: 20, step: 0.5, read: () => mode.repair?.after ?? 0, write: (v) => mode.repair && (mode.repair.after = v) },
    { key: 'repair.safe', group: COMMON, part: '傢俱維修', name: '復活後無敵多久', unit: '秒', about: '這段時間會閃爍，不能攻擊', least: 0.5, most: 15, step: 0.5, read: () => mode.repair?.safe ?? 0, write: (v) => mode.repair && (mode.repair.safe = v) },
  ]; // prettier-ignore
}
function personDials(p: Person, { mode }: Everything): Fitted[] {
  const brain = p.person.brain.with as Record<string, any>;
  const own = (key: string, group: string, dial: Bare): Fitted => ({ ...dial, key, group, read: () => brain[key], write: (v) => (brain[key] = v) });
  const share = (key: string, group: string, dial: Pick<Dial, 'name' | 'about' | 'least' | 'most'>): Fitted => ({ ...own(key, group, { unit: '%', step: 5, ...dial }), read: () => tidy(brain[key] * 100), write: (v) => (brain[key] = v / 100) });
  /** The shortest and the longest of something that is different every time. */
  const span = (key: string, group: string, names: [string, string], dial: Omit<Bare, 'name'>): Fitted[] =>
    names.map((name, i) => ({ ...dial, name, group, key: `${key}.${i === 0 ? 'least' : 'most'}`, read: () => brain[key][i], write: (v) => (brain[key][i] = v) }));
  const seconds = (least: number, most: number) => ({ unit: '秒', least, most, step: 0.1 });
  const metres = (least: number, most: number) => ({ ...METRES, least, most });
  const crowd = mode.people.find((c) => c.kinds.includes(p.id));
  const many = (unit: string): Fitted[] => [
    { key: 'count', group: '數量', name: '最少幾' + unit, unit, about: '小房子就是這麼多', least: 0, most: 20, step: 1, read: () => crowd?.count ?? 0, write: (v) => crowd && (crowd.count = v) },
    { key: 'every', group: '數量', name: '多大的房子多一' + unit, unit: '平方公尺', about: '房子越大越多。數字越小，越多', least: 30, most: 2000, step: 10, read: () => crowd?.every ?? 0, write: (v) => crowd && (crowd.every = v) },
  ];
  const pace = (name: string): Fitted => ({ key: 'speed', group: '走動', name, unit: '公尺／秒', least: 0.2, most: 8, step: 0.1, read: () => p.speed as number, write: (v) => (p.speed = v) });

  if (p.id === BABY) {
    const upset = reactionOf(mode, 'upset');
    return [
      pace('爬的速度'),
      ...span('go', '走動', ['一次爬多久，最短', '一次爬多久，最長'], seconds(0.5, 20)),
      ...span('rest', '走動', ['停下來多久，最短', '停下來多久，最長'], seconds(0.2, 20)),
      { ...seconds(2, 60), key: 'cries', group: '被碰到', name: '沒人安撫時哭多久', step: 1, read: () => upset?.seconds ?? 25, write: (v) => upset && (upset.seconds = v) },
      ...many('個'),
    ];
  }
  if (p.id === ADULT) {
    const summon = reactionOf(mode, 'summon');
    return [
      pace('跑步速度'),
      share('calm', '走動', { name: '不急的時候走多快', about: '去安撫寶寶、離開的時候，是跑步速度的幾成', least: 10, most: 100 }),
      { ...seconds(0.5, 15), key: 'comes', group: '被叫來', name: '碰到寶寶後多久進門', step: 0.5, read: () => summon?.seconds ?? 2, write: (v) => summon && (summon.seconds = v) },
      { ...metres(0, 10), key: 'escape', group: '被叫來', name: '離寶寶多遠才逃得掉', about: '還要在大人看不到的地方躲好', step: 0.25, read: () => brain.escape, write: (v) => { brain.escape = v; if (summon) summon.escape = v; } },
      own('sight', '被叫來', { ...metres(2, 15), name: '視野範圍', step: 0.5 }),
      own('eye', '被叫來', { ...metres(0.5, 2.2), name: '眼睛高度', about: '越高，越能越過矮的東西看到後面' }),
      own('puzzled', '被叫來', { ...seconds(0, 10), name: '找不到時東張西望多久', about: '這段時間又現身被看到，會繼續追' }),
      own('reach', '抓到', { ...metres(0.4, 2), name: '抓得到的距離' }),
      own('strike', '抓到', { ...seconds(0.05, 3), name: '抓到後多久打下去', step: 0.05 }),
      own('gloat', '抓到', { ...seconds(0, 5), name: '打壞後停多久' }),
      own('soothe', '安撫寶寶', { ...seconds(0.2, 20), name: '安撫多久寶寶才不哭' }),
    ];
  }
  const speed = p.speed as { share: number };
  return [
    { key: 'share', group: '走動', name: '追的速度', unit: '%', about: '100 是跟傢俱共用的走路速度一樣快', least: 10, most: 200, step: 5, read: () => tidy(speed.share * 100), write: (v) => (speed.share = v / 100) },
    share('calm', '走動', { name: '平常走多快', about: '是追的速度的幾成', least: 10, most: 100 }),
    ...span('roam', '走動', ['一次走多遠，最近', '一次走多遠，最遠'], metres(0.5, 25)),
    ...span('rest', '走動', ['休息多久，最短', '休息多久，最長'], seconds(0.2, 30)),
    own('sight', '看到', { ...metres(1, 15), name: '視野範圍', step: 0.25 }),
    { ...own('view', '看到', { name: '視野角度', unit: '度', about: '180 是正前方半圈，360 是連背後都看得到', least: 20, most: 360, step: 5 }), read: () => tidy(2 * Math.acos(brain.view) * DEGREES, 1), write: (v) => (brain.view = Math.cos(v / 2 / DEGREES)) },
    own('eye', '看到', { ...metres(0.2, 2.2), name: '眼睛高度', about: '越高，越能越過矮的東西看到後面' }),
    own('notice', '看到', { ...seconds(0.05, 3), name: '看到後多久開始追', step: 0.05 }),
    own('giveUp', '追', { ...metres(1, 40), name: '離多遠會放棄', step: 0.25 }),
    own('reach', '追', { ...metres(0.3, 2), name: '咬得到的距離' }),
    own('bite', '追', { ...seconds(0.05, 5), name: '咬多久才壞', about: '這段時間跑開就沒事', step: 0.05 }),
    own('puzzled', '追', { ...seconds(0, 15), name: '追丟後在原地聞多久' }),
    own('happy', '追', { ...seconds(0, 15), name: '咬壞後開心多久' }),
    ...many('隻'),
  ];
} // prettier-ignore

function turn(dials: Fitted[], values: Record<string, number> = {}) {
  const usual = new Map(dials.map((d) => [d.key, d.read()]));
  // Whatever depends on another one comes after it.
  for (const d of dials.toSorted((a, b) => Number(Boolean(a.after)) - Number(Boolean(b.after)))) {
    if (d.key in values || (d.after && d.after in values)) d.write(values[d.key] ?? usual.get(d.key)!);
  }
}

/** The whole content with some numbers changed. The files themselves stay as they are. */
export function tuned(numbers: Numbers, mode: Mode): Everything {
  // What cannot be turned, such as the models, is not copied.
  const all: Everything = {
    ...structuredClone({ shared: BASE, mode }),
    furniture: allFurniture.map((f) => ({ ...f, ...structuredClone({ attack: f.attack, skill: f.skill }), own: {} })),
    people: allNpcs.map((p) => ({ ...p, ...structuredClone({ speed: p.speed, person: p.person }) })),
  };
  turn(sharedDials(all), numbers[SHARED]);
  for (const f of all.furniture) turn(furnitureDials(f, all.shared), numbers[f.id]);
  for (const { id, kinds } of folk) for (const p of all.people) if (kinds.includes(p.id)) turn(personDials(p, all), numbers[id]);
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
  const p = all.people.find((x) => folk.find((one) => one.id === owner)?.kinds.includes(x.id));
  return p ? personDials(p, all) : [];
}

/** The last few contents that numbers were put on, to be read only. A slider asks for the same one dozens of times. */
const lately = new Map<string, Everything>();
const MOST_KEPT = 8;
function tunedToRead(numbers: Numbers): Everything {
  const key = JSON.stringify(numbers);
  let all = lately.get(key);
  if (!all) {
    all = tuned(numbers, EVERYTHING);
    if (lately.size >= MOST_KEPT) lately.delete(lately.keys().next().value!);
    lately.set(key, all);
  }
  return all;
}

const seldom = new Map<string, Set<string>>();
/** Judged by the files alone, so that nothing changes its place in a form while it is being turned. */
function rareOnes(owner: string): Set<string> {
  let keys = seldom.get(owner);
  if (!keys) {
    const dials = fit(owner, tunedToRead({}));
    seldom.set(owner, (keys = new Set(dials.filter((d) => d.rare).map((d) => d.key))));
  }
  return keys;
}

/** Everything that can be tuned about one owner, with its value under `numbers`. */
export function dialsOf(owner: string, numbers: Numbers = {}): DialValue[] {
  const rares = rareOnes(owner);
  return fit(owner, tunedToRead(numbers)).map(({ key, group, part, name, unit, about, least, most, step, read, follows }) => ({
    key,
    group,
    ...(part && { part }),
    name,
    unit,
    least,
    most,
    step,
    ...(about && { about }),
    ...(rares.has(key) && { rare: true }),
    value: tidy(read()),
    follows: follows?.() ?? false,
  }));
}
/** What a number is called where its group is not to be seen. */
export function fullName({ group, part, name }: Dial) {
  // What all furniture can do goes by names of its own.
  if (group === COMMON) return name;
  return `${part && ![STRIKES, MOVES, TIMING].includes(part) ? `${group}・${part}` : group}：${name}`;
}
export const tuningOwners = () => [SHARED, ...allFurniture.map((f) => f.id), ...folk.map((p) => p.id)];

const file = z.strictObject({
  format: z.literal('tuning'),
  formatVersion: z.literal(1),
  name: z.string().min(1).max(40),
  numbers: z.record(z.string().max(32), z.record(z.string().max(64), z.number())),
});
export const TUNING_BYTES = 65_536;

const UNKNOWN = 'unknown number';
/** Every number that is unknown or not allowed. */
function wrongNumbers(numbers: Numbers): { owner: string; key: string; problem: string }[] {
  const wrong: { owner: string; key: string; problem: string }[] = [];
  const owners = tuningOwners();
  for (const [owner, values] of Object.entries(numbers)) {
    const dials = new Map((owners.includes(owner) ? dialsOf(owner) : []).map((d) => [d.key, d]));
    for (const [key, value] of Object.entries(values)) {
      const dial = dials.get(key);
      if (!dial) wrong.push({ owner, key, problem: UNKNOWN });
      else if (!(value >= dial.least && value <= dial.most)) wrong.push({ owner, key, problem: `must be from ${dial.least} to ${dial.most}` });
    }
    for (const [key, dial] of dials) {
      if (!key.endsWith('.dash')) continue;
      const at = (other: string) => values[key.replace(/dash$/, other)] ?? dials.get(key.replace(/dash$/, other))?.value;
      const seconds = at('seconds')!;
      const most = farthestDash(seconds, (at('rush') ?? 0) / 100);
      if ((values[key] ?? dial.value) > most + 1e-6) wrong.push({ owner, key, problem: `goes at most ${most} metres in ${seconds} seconds` });
    }
  }
  return wrong;
}
/** Nothing moves faster than the rules allow, not even at the end of a dash that gets faster and faster. */
export const farthestDash = (seconds: number, rush = 0) => Math.floor((TOP_SPEED / (1 + rush)) * played(seconds) * 100) / 100;

/**
 * Numbers that are called something else now: `owner.key` as it was, and the key as it is, or null if the move that it
 * belonged to is gone. Published numbers, drafts and kept versions live longer than the program, so a key that has ever
 * been published is found in here for good.
 */
const RENAMED: Record<string, string | null> = {
  // Sucking has become the special attack of the vacuum cleaner; it no longer blows.
  ...renamed('vacuum', 'attack.suck', 'skill.suck', ['range', 'angle', 'damage', 'knock', 'pull', 'again', 'reachUp', 'reachDown']),
  ...renamed('vacuum', 'attack.grind', 'skill.grind', ['range', 'angle', 'damage', 'knock', 'pull', 'again', 'reachUp', 'reachDown']),
  ...renamed('vacuum', 'attack.active', 'skill.vacuuming', ['seconds', 'move']),
  ...renamed('vacuum', 'skill.hit', null, ['range', 'angle', 'damage', 'knock', 'pull', 'again', 'reachUp', 'reachDown']),
  ...renamed('vacuum', 'skill.active', null, ['seconds', 'move']),
  ...renamed('pouf', 'skill.active', 'skill.air', ['seconds', 'move']),
  // Whoever dashes does not walk at the same time, so this never did anything.
  ...renamed('sofa', 'attack.active', null, ['move']),
  ...renamed('pouf', 'attack.active', null, ['move']),
  // The washing machine slams its door instead of spinning, and throws laundry instead of spraying.
  ...renamed('washer', 'attack.hit', null, ['grow']),
  ...renamed('washer', 'attack.active', 'attack.flap', ['seconds', 'move']),
  ...renamed('washer', 'skill.hit', null, ['range', 'angle', 'pull', 'again']),
  ...renamed('washer', 'skill.hit', 'skill.throw', ['damage', 'knock', 'reachUp', 'reachDown']),
  ...renamed('washer', 'skill.active', null, ['seconds', 'move']),
};
function renamed(owner: string, from: string, to: string | null, keys: string[]) {
  return Object.fromEntries(keys.map((key) => [`${owner}.${from}.${key}`, to && `${to}.${key}`]));
}
/** Numbers from any time under the names they have now, without those that no longer mean anything. */
export function withNames(numbers: Numbers, names = RENAMED): Numbers {
  return Object.fromEntries(
    Object.entries(numbers).map(([owner, values]) => {
      const entries = Object.entries(values);
      const was = ([key]: [string, number]) => `${owner}.${key}` in names;
      const moved = entries.filter(was).flatMap(([key, v]): [string, number][] => {
        const now = names[`${owner}.${key}`];
        return now ? [[now, v]] : [];
      });
      // Where both are there, the present name counts.
      return [owner, Object.fromEntries([...moved, ...entries.filter((e) => !was(e))])];
    }),
  );
}

const inWords = (wrong: ReturnType<typeof wrongNumbers>) => wrong.map((w) => `${w.owner}.${w.key}: ${w.problem}`);
function parse(text: string, shape: z.ZodType<Tuning>): { data: Tuning } | { issues: string[] } {
  if (text.length > TUNING_BYTES) return { issues: [`the file is larger than ${TUNING_BYTES / 1024} KiB`] };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { issues: ['the file is not valid JSON'] };
  }
  const parsed = shape.safeParse(json);
  return parsed.success
    ? { data: { ...parsed.data, numbers: withNames(parsed.data.numbers) } }
    : { issues: parsed.error.issues.map((i) => `${i.path.join('.') || 'file'}: ${i.message}`) };
}

/** Reads a tuning that somebody brought. Anything unknown or not allowed is a problem. */
export function readTuning(text: string): { tuning: Tuning; issues: [] } | { tuning: null; issues: string[] } {
  const read = parse(text, file);
  if ('issues' in read) return { tuning: null, issues: read.issues };
  const issues = inWords(wrongNumbers(read.data.numbers));
  return issues.length > 0 ? { tuning: null, issues } : { tuning: read.data, issues: [] };
}

/** The numbers this version of the program knows, right or wrong. */
export function known(numbers: Numbers): Numbers {
  const named = withNames(numbers);
  const owners = tuningOwners().filter((owner) => named[owner]);
  return withoutEmpty(
    Object.fromEntries(
      owners.map((owner) => {
        const keys = new Set(dialsOf(owner).map((d) => d.key));
        return [owner, Object.fromEntries(Object.entries(named[owner]!).filter(([key, v]) => keys.has(key) && Number.isFinite(v)))];
      }),
    ),
  );
}

/** A short mark that is the same for the same numbers, by which two sides can tell whether they have the same. */
export function fingerprint(numbers: Numbers): string {
  const lines = Object.entries(numbers).flatMap(([owner, values]) => Object.entries(values).map(([key, v]) => `${owner}.${key}=${v}`));
  let hash = 0x811c9dc5;
  for (const c of lines.toSorted().join()) hash = Math.imul(hash ^ c.codePointAt(0)!, 0x01000193) >>> 0;
  return hash.toString(36);
}

/**
 * Reads the published numbers, which may be newer than the program: what it does not know is passed over and listed.
 * Anything else that is wrong refuses all of them, for what is left would be a mixture that nobody has ever tried.
 */
export function readPublished(text: string): { numbers: Numbers; skipped: string[] } | { numbers: null; issues: string[] } {
  const read = parse(text, file.loose() as unknown as z.ZodType<Tuning>);
  if ('issues' in read) return { numbers: null, issues: read.issues };
  const wrong = wrongNumbers(read.data.numbers);
  const refused = wrong.filter((w) => w.problem !== UNKNOWN);
  if (refused.length > 0) return { numbers: null, issues: inWords(refused) };
  return { numbers: known(read.data.numbers), skipped: wrong.map((w) => `${w.owner}.${w.key}`) };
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
