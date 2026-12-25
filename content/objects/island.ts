import type { FixedObject } from '../types.ts';

export const island: FixedObject = {
  name: '中島',
  en: { name: 'Kitchen island' },
  rules: { id: 'island', size: [260, 100], lengths: [160, 400], top: 90, stand: true, blocksMove: true, look: 'island' },
  colours: ['#eef0ee', '#8fa7a5'],
  patches: [
    [0.04, 0.12, 0.96, 0.88, '#f8faf8'],
    [0.72, 0.26, 0.88, 0.74, '#b9c9cc', 0.006],
    [0.74, 0.34, 0.86, 0.66, '#dbe7e9', 0.008],
  ],
};
