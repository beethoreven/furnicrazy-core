import type { FixedObject } from '../types.ts';

export const pillar: FixedObject = {
  name: '柱子',
  en: { name: 'Pillar' },
  rules: { id: 'pillar', size: [40, 40], top: 240, stand: false, blocksMove: true, look: 'pillar' },
  colours: ['#fff6e6', '#dcc3a0'],
  model: {
    colours: { base: '#e7cfae', shaft: '#f3dfc3', cap: '#fff6e6' },
    parts: [
      { shape: { kind: 'box', size: [0.4, 0.16, 0.4], r: 0.02 }, paint: 'base' },
      { shape: { kind: 'cyl', r: 0.16, rTop: 0.14, h: 2.1 }, at: [0, 0.16, 0], paint: 'shaft' },
      { shape: { kind: 'box', size: [0.4, 0.14, 0.4], r: 0.02 }, at: [0, 2.26, 0], paint: 'cap' },
    ],
  },
};
