import type { FixedObject } from '../types.ts';

export const tea_table: FixedObject = {
  name: '矮桌',
  en: { name: 'Low table' },
  rules: { id: 'tea_table', size: [120, 80], top: 35, stand: false, blocksMove: true, look: 'tea_table' },
  colours: ['#b9764a', '#7d4c2e'],
  patches: [
    [0.05, 0.08, 0.95, 0.92, '#cf8c5c'],
    [0.42, 0.36, 0.58, 0.6, '#fffaf0', 0.006],
    [0.46, 0.42, 0.54, 0.54, '#9ec27f', 0.008],
  ],
};
