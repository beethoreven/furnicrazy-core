import { allHouses } from './houses.ts';
import { allModes } from './modes.ts';

interface Shared {
  id: string;
  name: string;
}
/** What the host of a room may change. The form in the lobby and the check on the server are both made from this list. */
export type RoomSetting =
  | (Shared & { kind: 'choice'; options: { value: string; name: string; about?: string }[]; usual: string })
  | (Shared & { kind: 'number'; least: number; most: number; step: number; usual: number });
export type SettingValue = string | number;

/** The house that the players of a room brought themselves. */
export const OWN_HOUSE = 'own';

export const roomSettings: RoomSetting[] = [
  {
    id: 'mode',
    name: '玩法',
    kind: 'choice',
    usual: allModes[0]!.rules.id,
    options: allModes.map((m) => ({ value: m.rules.id, name: m.name, about: m.about })),
  },
  { id: 'house', name: '房子', kind: 'choice', usual: allHouses[0]!.id, options: allHouses.map((h) => ({ value: h.id, name: h.name })) },
  { id: 'furniture', name: '傢俱總數（真的加假的）', kind: 'number', least: 10, most: 40, step: 2, usual: 30 },
];

export const usualSettings = (): Record<string, SettingValue> => Object.fromEntries(roomSettings.map((s) => [s.id, s.usual]));

/** The nearest allowed value, or null if there is none. */
export function allowedValue(id: string, value: SettingValue): SettingValue | null {
  const s = roomSettings.find((r) => r.id === id);
  if (s?.kind === 'choice') return s.options.some((o) => o.value === value) ? value : null;
  if (s?.kind !== 'number' || typeof value !== 'number' || !Number.isFinite(value)) return null;
  const stepped = s.least + Math.round((value - s.least) / s.step) * s.step;
  return Math.min(s.most, Math.max(s.least, stepped));
}
