import type { FixedObject } from '../types.ts';

/** A big bath with a stone rim, for many at once. Nobody walks through it, but everybody looks over it. */
export const hot_bath: FixedObject = {
  name: '大浴池',
  en: { name: 'Hot spring bath' },
  rules: { id: 'hot_bath', size: [360, 240], lengths: [240, 600], top: 28, stand: false, blocksMove: true, look: 'hot_bath' },
  colours: ['#a9aaa2', '#7f817a'],
  patches: [
    [0.05, 0.08, 0.95, 0.92, '#7cc3cf'],
    [0.09, 0.14, 0.91, 0.86, '#93d3dc', 0.006],
    [0.2, 0.26, 0.46, 0.34, '#c9edf1', 0.009],
    [0.55, 0.6, 0.82, 0.68, '#c9edf1', 0.009],
  ],
};
