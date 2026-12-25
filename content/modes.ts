import type { Mode } from '../src/model.ts';
import { breeds } from './npc/dogs.ts';

/** Everybody for themselves; the most points win. */
export const classic: Mode = {
  id: 'classic',
  players: [2, 8],
  decoys: 4.2,
  framed: 6,
  seconds: 120,
  points: { broke: 1, survived: 2, unbroken: 0 },
  hurtReveals: true,
  repair: null,
  ending: { use: 'last.standing' },
  people: [],
  triggers: [],
};

/** Something that can be played on top of the basic rules, together with all the others: who else is in the house, and what follows when they are touched. */
export interface Extra {
  id: string;
  name: string;
  /** For the lobby. */
  about: string;
  en: { name: string; about: string };
  people: Mode['people'];
  triggers: Mode['triggers'];
  repair?: Mode['repair'];
  /** Points for never having been broken, where that is not the same as being whole at the end. */
  unbroken?: number;
}
const babies: Extra = {
  id: 'babies',
  name: '寶寶在家',
  about: '寶寶會到處爬，碰到就哭，大人會衝進來把你打壞。離寶寶遠一點，趁大人沒看到時躲好才逃得掉。被大人打壞的，誰都不加分。',
  en: {
    name: 'Babies at Home',
    about:
      'Babies crawl about and cry when touched, and an adult rushes in to smash you. Keep away from the babies: you only escape if you hide where the adult cannot see you. Nobody scores for what the adult breaks.',
  },
  people: [{ kinds: ['baby'], count: 3, every: 130 }],
  triggers: [
    {
      on: 'touch',
      npc: 'baby',
      do: [
        { use: 'upset', with: { seconds: 25 } },
        { use: 'summon', with: { kind: 'adult', seconds: 2, entrance: 'adult', escape: 3 } },
      ],
    },
  ],
};
const DOGS = breeds.map((b) => b.id);
const pets: Extra = {
  id: 'pets',
  name: '寵物當家',
  about: '狗在家裡走來走去，看到長眼睛的傢俱就追，追到就咬壞。牠跑得比你慢，也不會開門：逃到牠看不到的地方躲好，或是跑遠一點。',
  en: {
    name: 'Pets in Charge',
    about:
      'Dogs roam the house, chase any furniture with eyes and bite it to pieces. They are slower than you and cannot open doors: hide where they cannot see you, or get far enough away.',
  },
  people: [{ kinds: DOGS, count: 2, every: 260 }],
  triggers: DOGS.map((npc) => ({ on: 'touch' as const, npc, do: [{ use: 'startle' }] })),
};
const repairs: Extra = {
  id: 'repairs',
  name: '傢俱維修',
  about:
    '被打壞不會出局，修好就在屋裡隨便一個地方復活。剛回來的那幾秒會閃爍，誰都打不壞你，你可以走動、躲和拉門，但還不能攻擊。打到時間到為止，整場沒壞過的額外加 3 分。',
  en: {
    name: 'Furniture Repair',
    about:
      'Being broken does not put you out: once repaired, you return somewhere in the house. For the first few seconds you blink and nobody can break you; you can walk, hide and slide doors, but not attack. Play goes on until time is up, and never being broken is worth 3 extra points.',
  },
  people: [],
  triggers: [],
  repair: { after: 3, safe: 3 },
  unbroken: 3,
};
export const extras: Extra[] = [babies, pets, repairs];

export const BASIC = {
  name: '大亂鬥',
  about: '打壞越多對手，分數越高。',
  en: { name: 'Free-for-all', about: 'The more opponents you break, the higher you score.' },
};
/** The basic rules with some extras on top, whatever their order. */
export function modeWith(ids: readonly string[]): Mode {
  const chosen = extras.filter((e) => ids.includes(e.id));
  return {
    ...classic,
    id: [classic.id, ...chosen.map((e) => e.id)].join('+'),
    people: structuredClone(chosen.flatMap((e) => e.people)),
    triggers: structuredClone(chosen.flatMap((e) => e.triggers)),
    repair: structuredClone(chosen.find((e) => e.repair)?.repair ?? null),
    points: { ...classic.points, unbroken: chosen.reduce((sum, e) => sum + (e.unbroken ?? 0), 0) },
  };
}
/** The same by the name of the mode, which lists the extras. */
export const modeById = (id: string) => modeWith(id.split('+'));

/** How points are given, in one sentence. */
export const pointsInWords = ({ points }: Mode) =>
  `打壞一個對手加 ${points.broke} 分，${points.unbroken > 0 ? '時間到時沒壞' : '活到最後'}加 ${points.survived} 分，${points.unbroken > 0 ? `整場都沒壞過再加 ${points.unbroken} 分，` : ''}同分就同名次。`;

const pointsOf = (n: number) => `${n} ${n === 1 ? 'point' : 'points'}`;
export const pointsInEnglish = ({ points }: Mode) =>
  `Breaking an opponent is worth ${pointsOf(points.broke)}, and ${points.unbroken > 0 ? 'being whole when time is up' : 'surviving to the end'} ${pointsOf(points.survived)}. ${points.unbroken > 0 ? `Never being broken adds ${pointsOf(points.unbroken)}. ` : ''}Equal points share a place.`;
