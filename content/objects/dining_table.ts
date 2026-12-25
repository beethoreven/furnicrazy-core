import type { FixedObject } from '../types.ts';

export const dining_table: FixedObject = {
  name: '餐桌',
  en: { name: 'Dining table' },
  rules: { id: 'dining_table', size: [220, 100], lengths: [140, 400], top: 75, stand: false, blocksMove: true, look: 'dining_table' },
  colours: ['#c58a5c', '#875838'],
  patches: [
    [0.02, 0.05, 0.98, 0.95, '#d59c6d'],
    [0.02, 0.36, 0.98, 0.64, '#fff3dc', 0.006],
    [0.12, 0.1, 0.2, 0.3, '#ffffff', 0.008],
    [0.46, 0.1, 0.54, 0.3, '#ffffff', 0.008],
    [0.8, 0.1, 0.88, 0.3, '#ffffff', 0.008],
    [0.12, 0.7, 0.2, 0.9, '#ffffff', 0.008],
    [0.46, 0.7, 0.54, 0.9, '#ffffff', 0.008],
    [0.8, 0.7, 0.88, 0.9, '#ffffff', 0.008],
    [0.47, 0.42, 0.53, 0.58, '#8fbf72', 0.01],
  ],
};
