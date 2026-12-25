import type { FixedObject } from '../types.ts';

export const stone_lantern: FixedObject = {
  name: '石燈籠',
  en: { name: 'Stone lantern' },
  rules: { id: 'stone_lantern', size: [60, 60], top: 150, stand: false, blocksMove: true, look: 'stone_lantern' },
  colours: ['#cfd0c9', '#94978f'],
  model: {
    colours: { stone: '#bfc1b9', light: '#dcddd6', glow: '#ffd98a' },
    parts: [
      { shape: { kind: 'cyl', r: 0.26, h: 0.14 }, paint: 'stone' },
      { shape: { kind: 'cyl', r: 0.1, h: 0.66 }, at: [0, 0.14, 0], paint: 'stone' },
      { shape: { kind: 'cyl', r: 0.24, h: 0.1 }, at: [0, 0.78, 0], paint: 'light' },
      { shape: { kind: 'box', size: [0.28, 0.24, 0.28], r: 0.03 }, at: [0, 0.88, 0], paint: 'glow' },
      { shape: { kind: 'cyl', r: 0.3, rTop: 0.08, h: 0.24 }, at: [0, 1.12, 0], paint: 'light' },
      { shape: { kind: 'ball', size: [0.14, 0.16, 0.14] }, at: [0, 1.34, 0], paint: 'stone' },
    ],
  },
};
