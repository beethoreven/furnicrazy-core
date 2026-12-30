import { ANY, houses, practiceHouse } from './houses.ts';
import type { Mode } from '../src/model.ts';
import { classic, extras, modeWith } from './modes.ts';

/** What the host of a room may change. The form in the lobby and the check on the server are both made from this list. */
export interface RoomSetting {
  id: string;
  name: string;
  en: { name: string };
  options: { value: string; name: string; about?: string; en: { name: string; about?: string } }[];
  usual: string;
  /** Switches something on that is played on top of the basic rules. */
  isExtra?: true;
}
export type SettingValue = string;

/** Chosen for whatever the players of a room brought themselves: a house, or tuned numbers. */
export const OWN = 'own';
export const ON = 'on';
export const OFF = 'off';

/** The longest limit there is, in seconds. A match without one goes on for no longer than this once other rooms wait for their turn. */
export const LONGEST_MATCH = 720;
const lengthInWords = (seconds: number) => (seconds === 0 ? '不限' : seconds < 120 ? `${seconds} 秒` : `${seconds / 60} 分鐘`);
const lengthInEnglish = (seconds: number) => (seconds === 0 ? 'No limit' : seconds < 120 ? `${seconds} seconds` : `${seconds / 60} minutes`);
const DECOYS: Record<string, number> = { few: 0.6, usual: 1, many: 1.7 };

export const roomSettings: RoomSetting[] = [
  // Every extra is a switch of its own, so any number of them can be on.
  ...extras.map((e): RoomSetting => ({
    id: e.id,
    name: e.name,
    en: { name: e.en.name },
    usual: OFF,
    options: [
      { value: OFF, name: '關', en: { name: 'Off' } },
      { value: ON, name: '開', about: e.about, en: { name: 'On', about: e.en.about } },
    ],
    isExtra: true,
  })),
  {
    id: 'house',
    name: '房子',
    en: { name: 'House' },
    usual: ANY,
    options: [
      {
        value: ANY,
        name: '隨機',
        about: '每一場換一間，照人數挑大小。',
        en: { name: 'Random', about: 'Another house every match, sized for the number of players.' },
      },
      ...houses.map((h) => ({ value: h.scene.id, name: h.scene.name, about: h.about, en: { name: h.en.name, about: h.en.about } })),
    ],
  },
  {
    id: 'decoys',
    name: '真傢俱',
    en: { name: 'Real furniture' },
    usual: 'usual',
    options: [
      { value: 'few', name: '少', en: { name: 'Few' } },
      { value: 'usual', name: '普通', about: '房子越大，真傢俱越多。', en: { name: 'Normal', about: 'The bigger the house, the more real furniture.' } },
      { value: 'many', name: '多', en: { name: 'Many' } },
    ],
  },
  {
    id: 'seconds',
    name: '每場時間',
    en: { name: 'Match length' },
    usual: String(classic.seconds ?? 0),
    options: [60, 120, 180, 300, 480, LONGEST_MATCH, 0].map((s) => ({
      value: String(s),
      name: lengthInWords(s),
      about:
        s === 0
          ? `打到只剩一件傢俱為止。有別的房間在排隊時，最多再打 ${LONGEST_MATCH / 60} 分鐘；開「傢俱維修」時，整場最多 ${LONGEST_MATCH / 60} 分鐘。`
          : '時間到就結算。',
      en: {
        name: lengthInEnglish(s),
        about:
          s === 0
            ? `Until one piece of furniture is left. While other rooms wait for their turn, ${LONGEST_MATCH / 60} more minutes at most; with Furniture Repair on, ${LONGEST_MATCH / 60} minutes in all.`
            : 'Points are counted when time is up.',
      },
    })),
  },
  {
    id: 'numbers',
    name: '傢俱數值',
    en: { name: 'Furniture numbers' },
    usual: 'published',
    options: [{ value: 'published', name: '正式的', en: { name: 'Official' } }],
  },
];

export const usualSettings = (): Record<string, SettingValue> => Object.fromEntries(roomSettings.map((s) => [s.id, s.usual]));
/** On one's own there is little to look for in a big house. */
export const practiceSettings = (): Record<string, SettingValue> => ({ ...usualSettings(), house: practiceHouse.scene.id });

/** The mode of a match as the room has set it up. */
export function modeFor(settings: Record<string, SettingValue>): Mode {
  const mode = modeWith(extras.map((e) => e.id).filter((id) => settings[id] === ON));
  const chosen = settings.seconds === undefined ? mode.seconds : Number(settings.seconds) || null;
  // Where everything is repaired, nothing but the clock ends a match.
  const seconds = mode.repair ? (chosen ?? LONGEST_MATCH) : chosen;
  return { ...mode, decoys: mode.decoys * (DECOYS[settings.decoys ?? 'usual'] ?? 1), seconds };
}

/** The value if it is one of the options, or null. */
export const allowedValue = (id: string, value: unknown): SettingValue | null =>
  roomSettings.find((r) => r.id === id)?.options.find((o) => o.value === value)?.value ?? null;
