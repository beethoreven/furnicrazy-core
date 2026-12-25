import type { FixedObject } from '../types.ts';

/** With its chimney it goes up to the ceiling. */
export const fireplace: FixedObject = {
  name: '壁爐',
  en: { name: 'Fireplace' },
  rules: { id: 'fireplace', size: [180, 60], top: 235, stand: false, blocksMove: true, look: 'fireplace' },
  colours: ['#d99a80', '#b0664d'],
  model: {
    colours: { brick: '#cf8468', cap: '#eab69c', mantel: '#f7ead6', hole: '#3a2f33', fire: '#ff9f4a', hot: '#ffd166' },
    parts: [
      { shape: { kind: 'box', size: [1.8, 1.15, 0.6], r: 0.02 }, paint: 'brick' },
      { shape: { kind: 'box', size: [1.8, 0.1, 0.6], r: 0.02 }, at: [0, 1.12, 0], paint: 'mantel' },
      { shape: { kind: 'box', size: [1.1, 1.13, 0.4], r: 0.02 }, at: [0, 1.2, -0.1], paint: 'brick' },
      { shape: { kind: 'box', size: [1.2, 0.06, 0.5], r: 0.02 }, at: [0, 2.29, -0.05], paint: 'cap' },
      { shape: { kind: 'box', size: [0.9, 0.7, 0.03], r: 0.01 }, at: [0, 0.06, 0.288], paint: 'hole' },
      { shape: { kind: 'ball', size: [0.5, 0.42, 0.04] }, at: [0, 0.08, 0.3], paint: 'fire' },
      { shape: { kind: 'ball', size: [0.26, 0.26, 0.04] }, at: [0, 0.08, 0.309], paint: 'hot' },
    ],
  },
};
