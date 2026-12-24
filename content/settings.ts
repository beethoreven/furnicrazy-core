import { ANY, houses, practiceHouse } from './houses.ts';
import type { Mode } from '../src/model.ts';
import { allModes, classic, modeById } from './modes.ts';

/** What the host of a room may change. The form in the lobby and the check on the server are both made from this list. */
export interface RoomSetting {
  id: string;
  name: string;
  options: { value: string; name: string; about?: string }[];
  usual: string;
}
export type SettingValue = string;

/** Chosen for whatever the players of a room brought themselves: a house, or tuned numbers. */
export const OWN = 'own';

const lengthInWords = (seconds: number) => (seconds === 0 ? '不限' : seconds < 120 ? `${seconds} 秒` : `${seconds / 60} 分鐘`);
const DECOYS: Record<string, number> = { few: 0.6, usual: 1, many: 1.7 };

export const roomSettings: RoomSetting[] = [
  {
    id: 'mode',
    name: '玩法',
    usual: allModes[0]!.rules.id,
    options: allModes.map((m) => ({ value: m.rules.id, name: m.name, about: m.about })),
  },
  {
    id: 'house',
    name: '房子',
    usual: ANY,
    options: [
      { value: ANY, name: '隨機', about: '每一場換一間，照人數挑大小。' },
      ...houses.map((h) => ({ value: h.scene.id, name: h.scene.name, about: h.about })),
    ],
  },
  {
    id: 'decoys',
    name: '假傢俱',
    usual: 'usual',
    options: [
      { value: 'few', name: '少' },
      { value: 'usual', name: '普通', about: '房子越大，假傢俱越多。' },
      { value: 'many', name: '多' },
    ],
  },
  {
    id: 'seconds',
    name: '每場時間',
    usual: String(classic.seconds ?? 0),
    options: [classic.seconds ?? 0, 180, 300, 480, 720, 0].map((s) => ({
      value: String(s),
      name: lengthInWords(s),
      about: s === 0 ? '打到只剩一件傢俱為止。' : '時間到就結算。',
    })),
  },
  { id: 'numbers', name: '傢俱數值', usual: 'published', options: [{ value: 'published', name: '正式的' }] },
];

export const usualSettings = (): Record<string, SettingValue> => Object.fromEntries(roomSettings.map((s) => [s.id, s.usual]));
/** On one's own there is little to look for in a big house. */
export const practiceSettings = (): Record<string, SettingValue> => ({ ...usualSettings(), house: practiceHouse.scene.id });

/** The mode of a match as the room has set it up. */
export function modeFor(settings: Record<string, SettingValue>): Mode {
  const mode = modeById(String(settings.mode));
  const seconds = settings.seconds === undefined ? mode.seconds : Number(settings.seconds) || null;
  return { ...mode, decoys: mode.decoys * (DECOYS[settings.decoys ?? 'usual'] ?? 1), seconds };
}

/** The value if it is one of the options, or null. */
export const allowedValue = (id: string, value: unknown): SettingValue | null =>
  roomSettings.find((r) => r.id === id)?.options.find((o) => o.value === value)?.value ?? null;
