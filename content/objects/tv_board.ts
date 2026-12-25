import type { FixedObject } from '../types.ts';

export const tv_board: FixedObject = {
  name: '電視櫃',
  en: { name: 'TV stand' },
  rules: { id: 'tv_board', size: [160, 40], top: 50, stand: false, blocksMove: true, look: 'tv_board' },
  colours: ['#8a6a5a', '#5f473c'],
  patches: [[0.18, 0.5, 0.82, 0.78, '#2f2b36']],
};
