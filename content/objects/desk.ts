import type { FixedObject } from '../types.ts';

export const desk: FixedObject = {
  name: '書桌',
  en: { name: 'Desk' },
  rules: { id: 'desk', size: [150, 70], top: 75, stand: false, blocksMove: true, look: 'desk' },
  colours: ['#a8744c', '#74492d'],
  patches: [
    [0.04, 0.08, 0.96, 0.92, '#bb865c'],
    [0.34, 0.3, 0.62, 0.8, '#fffaf0', 0.006],
    [0.37, 0.38, 0.58, 0.42, '#9aa7b5', 0.008],
    [0.37, 0.5, 0.55, 0.54, '#9aa7b5', 0.008],
    [0.78, 0.2, 0.88, 0.45, '#ffd166', 0.008],
  ],
};
