import type { FixedObject } from '../types.ts';

/** Built of brick, with holes for big pans. */
export const old_stove: FixedObject = {
  name: '大灶',
  en: { name: 'Brick stove' },
  rules: { id: 'old_stove', size: [200, 90], top: 80, stand: false, blocksMove: true, look: 'old_stove' },
  colours: ['#d99a7c', '#a9634a'],
  model: {
    colours: { brick: '#cf8a6d', top: '#e6c3a6', pan: '#3f3d45', lid: '#b98a5b', knob: '#7d5636', fire: '#ff9f4a' },
    parts: [
      { shape: { kind: 'box', size: [2, 0.7, 0.9], r: 0.03 }, paint: 'brick' },
      { shape: { kind: 'box', size: [2, 0.08, 0.9], r: 0.03 }, at: [0, 0.7, 0], paint: 'top' },
      { shape: { kind: 'cyl', r: 0.33, h: 0.05 }, at: [-0.5, 0.76, 0], paint: 'pan' },
      { shape: { kind: 'cyl', r: 0.33, h: 0.05 }, at: [0.5, 0.76, 0], paint: 'pan' },
      { shape: { kind: 'cyl', r: 0.28, rTop: 0.24, h: 0.06 }, at: [0.5, 0.8, 0], paint: 'lid' },
      { shape: { kind: 'box', size: [0.2, 0.05, 0.06], r: 0.02 }, at: [0.5, 0.86, 0], paint: 'knob' },
      { shape: { kind: 'box', size: [0.34, 0.26, 0.04], r: 0.02 }, at: [-0.5, 0.1, 0.44], paint: 'fire' },
      { shape: { kind: 'box', size: [0.34, 0.26, 0.04], r: 0.02 }, at: [0.5, 0.1, 0.44], paint: 'pan' },
    ],
  },
};
