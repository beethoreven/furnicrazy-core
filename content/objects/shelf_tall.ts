import type { FixedObject } from '../types.ts';

const BOOKS = ['#e4736b', '#8cbf83', '#6fb1c9', '#b493c9', '#f3c969', '#e4736b', '#8cbf83', '#6fb1c9', '#b493c9'];

export const shelf_tall: FixedObject = {
  name: '書櫃',
  en: { name: 'Bookcase' },
  rules: { id: 'shelf_tall', size: [120, 40], top: 200, stand: false, blocksMove: true, look: 'shelf_tall' },
  colours: ['#dba067', '#a86f3d'],
  patches: BOOKS.map((colour, i) => [0.08 + i * 0.093, 0.2, 0.155 + i * 0.093, 0.8 - (i % 3) * 0.12, colour]),
};
