import type { FixedObject } from '../types.ts';

export const loft: FixedObject = {
  name: '高台',
  en: { name: 'Loft' },
  rules: { id: 'loft', size: [200, 90], top: 150, stand: true, blocksMove: true, look: 'loft' },
  colours: ['#e9b8a0', '#a8674c'],
  patches: [
    [0.03, 0.08, 0.97, 0.92, '#f3cdb6'],
    [0.3, 0.25, 0.7, 0.75, '#c98fa8'],
    [0.33, 0.31, 0.67, 0.69, '#e0abc0', 0.006],
  ],
};
