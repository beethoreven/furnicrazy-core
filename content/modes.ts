import type { Mode } from '../src/model.ts';

/** Everybody for themselves; the last player's furniture standing wins. */
export const classic: Mode = {
  id: 'classic',
  players: [2, 8],
  furniture: 30,
  sightRadius: 6,
  hurtReveals: true,
  victory: { use: 'last.standing' },
};
