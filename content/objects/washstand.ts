import type { FixedObject } from '../types.ts';

export const washstand: FixedObject = {
  name: '洗手台',
  en: { name: 'Washbasin' },
  rules: { id: 'washstand', size: [120, 50], lengths: [80, 260], top: 85, stand: false, blocksMove: true, look: 'washstand' },
  colours: ['#f4f1ea', '#a9b9b5'],
  patches: [
    [0.3, 0.2, 0.7, 0.86, '#ffffff'],
    [0.34, 0.28, 0.66, 0.78, '#b7dbe6', 0.006],
    [0.47, 0.06, 0.53, 0.34, '#9aa7ad', 0.01],
  ],
};
