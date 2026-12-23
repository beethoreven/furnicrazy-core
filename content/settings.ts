/** What the host of a room may change. The form in the lobby and the check on the server are both made from this list. */
export interface RoomSetting {
  id: string;
  name: string;
  least: number;
  most: number;
  step: number;
  usual: number;
}
export const roomSettings: RoomSetting[] = [{ id: 'furniture', name: '傢俱總數（真的加假的）', least: 10, most: 40, step: 2, usual: 30 }];

export const usualSettings = (): Record<string, number> => Object.fromEntries(roomSettings.map((s) => [s.id, s.usual]));

/** The nearest allowed value, or null if there is no such setting. */
export function allowedValue(id: string, value: number): number | null {
  const s = roomSettings.find((r) => r.id === id);
  if (!s || !Number.isFinite(value)) return null;
  const stepped = s.least + Math.round((value - s.least) / s.step) * s.step;
  return Math.min(s.most, Math.max(s.least, stepped));
}
