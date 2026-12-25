import type { FixedObject } from '../types.ts';

/** Just too high to look over from the ground. */
export const hedge: FixedObject = {
  name: '灌木叢',
  en: { name: 'Shrub' },
  rules: { id: 'hedge', size: [200, 60], lengths: [80, 600], top: 130, stand: false, blocksMove: true, look: 'hedge' },
  colours: ['#86bb6d', '#588a4b'],
  patches: [
    [0.03, 0.12, 0.3, 0.5, '#9acb80'],
    [0.36, 0.42, 0.66, 0.86, '#93c579'],
    [0.7, 0.14, 0.95, 0.56, '#9acb80'],
    [0.12, 0.64, 0.17, 0.8, '#f7a7b5', 0.01],
    [0.5, 0.18, 0.55, 0.34, '#fff3dc', 0.01],
    [0.84, 0.66, 0.89, 0.82, '#f7a7b5', 0.01],
  ],
};
