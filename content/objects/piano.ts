import type { FixedObject } from '../types.ts';

export const piano: FixedObject = {
  name: '鋼琴',
  en: { name: 'Piano' },
  rules: { id: 'piano', size: [160, 170], top: 100, stand: false, blocksMove: true, look: 'piano' },
  colours: ['#3b3a44', '#26252d'],
  model: {
    colours: { black: '#3b3a44', lid: '#4c4b57', keys: '#fffaf0', dark: '#26252d', page: '#fff3dc' },
    parts: [
      { shape: { kind: 'box', size: [1.6, 0.3, 0.8], r: 0.05 }, at: [0, 0.62, 0.42], paint: 'black' },
      { shape: { kind: 'box', size: [1.1, 0.3, 1.1], r: 0.2 }, at: [-0.25, 0.62, -0.28], paint: 'black' },
      { shape: { kind: 'box', size: [1.02, 0.04, 1], r: 0.015 }, at: [-0.25, 0.92, -0.26], paint: 'lid' },
      { shape: { kind: 'box', size: [1.44, 0.04, 0.2], r: 0.01 }, at: [0, 0.91, 0.7], paint: 'keys' },
      ...Array.from({ length: 9 }, (_, i) => ({
        shape: { kind: 'box' as const, size: [0.05, 0.03, 0.11] as const, r: 0.008 },
        at: [-0.6 + i * 0.15, 0.945, 0.66] as const,
        paint: 'dark',
      })),
      { shape: { kind: 'box', size: [0.5, 0.05, 0.16], r: 0.01 }, at: [0, 0.94, 0.42], paint: 'page' },
      { shape: { kind: 'cyl', r: 0.05, h: 0.64 }, at: [0.68, 0, 0.62], paint: 'dark', mirrorX: true },
      { shape: { kind: 'cyl', r: 0.05, h: 0.64 }, at: [-0.3, 0, -0.6], paint: 'dark' },
    ],
  },
};
