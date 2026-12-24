import type { Mode } from '../src/model.ts';

export interface ModeFile {
  name: string;
  /** One sentence for the lobby. */
  about: string;
  rules: Mode;
}

/** Everybody for themselves; the last player's furniture standing wins. */
export const classic: Mode = {
  id: 'classic',
  players: [2, 8],
  decoys: 4.2,
  framed: 6,
  seconds: null,
  hurtReveals: true,
  victory: { use: 'last.standing' },
  people: [],
  triggers: [],
};

/** Babies crawl about. Touch one and an adult comes running, who breaks the furniture that did it. */
const babies: Mode = {
  ...classic,
  id: 'babies',
  people: [{ kind: 'baby', count: 3, every: 130 }],
  triggers: [{ on: 'touch', npc: 'baby', do: [{ use: 'summon', with: { kind: 'adult', seconds: 2, entrance: 'adult', escape: 3 } }] }],
};

export const allModes: ModeFile[] = [
  { name: '大亂鬥', about: '打壞其他人的傢俱，最後留下的獲勝。', rules: classic },
  { name: '寶寶在家', about: '寶寶會到處爬。碰到寶寶，大人就衝進來把你打壞；離寶寶遠一點，趁大人沒看到時躲好才逃得掉。', rules: babies },
];
export const modeById = (id: string) => (allModes.find((m) => m.rules.id === id) ?? allModes[0]!).rules;
