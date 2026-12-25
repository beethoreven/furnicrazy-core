import type { FixedObject } from '../types.ts';

/** High enough that those on it and those beside it cannot reach each other. */
export const platform: FixedObject = {
  name: '木地台',
  en: { name: 'Wooden platform' },
  rules: { id: 'platform', size: [360, 260], lengths: [240, 600], top: 50, stand: true, blocksMove: true, look: 'platform' },
  colours: ['#b98b69', '#8d6348'],
  patches: [
    [0.03, 0.04, 0.485, 0.48, '#cdd59a'],
    [0.515, 0.04, 0.97, 0.48, '#c3cd8d'],
    [0.03, 0.52, 0.485, 0.96, '#c3cd8d'],
    [0.515, 0.52, 0.97, 0.96, '#cdd59a'],
  ],
};
