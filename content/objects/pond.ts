import type { FixedObject } from '../types.ts';

/** Nobody walks through it, but everybody looks across. */
export const pond: FixedObject = {
  name: '水池',
  en: { name: 'Pond' },
  rules: { id: 'pond', size: [300, 200], lengths: [160, 700], top: 22, stand: false, blocksMove: true, look: 'pond' },
  colours: ['#c4c6bd', '#8f928a'],
  patches: [
    [0.06, 0.08, 0.94, 0.92, '#7fb9cf'],
    [0.1, 0.14, 0.9, 0.86, '#92c9dc', 0.006],
    [0.24, 0.26, 0.36, 0.44, '#8fbf72', 0.009],
    [0.62, 0.56, 0.72, 0.72, '#8fbf72', 0.009],
    [0.65, 0.6, 0.69, 0.67, '#f7a7b5', 0.012],
    [0.44, 0.6, 0.52, 0.64, '#f3854f', 0.009],
    [0.74, 0.28, 0.82, 0.32, '#fffaf0', 0.009],
  ],
};
