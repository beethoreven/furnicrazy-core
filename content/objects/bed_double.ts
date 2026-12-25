import type { FixedObject } from '../types.ts';

export const bed_double: FixedObject = {
  name: '雙人床',
  en: { name: 'Double bed' },
  rules: { id: 'bed_double', size: [170, 210], top: 60, stand: false, blocksMove: true, look: 'bed_double' },
  colours: ['#b98458', '#8d5f3c'],
  model: {
    colours: { wood: '#b98458', sheet: '#fffaf0', quilt: '#8fb3d9', fold: '#b9d0ea', pillow: '#ffffff' },
    parts: [
      { shape: { kind: 'box', size: [1.7, 0.6, 0.1], r: 0.03 }, at: [0, 0, -1], paint: 'wood' },
      { shape: { kind: 'box', size: [1.66, 0.26, 1.96], r: 0.03 }, at: [0, 0, 0.05], paint: 'wood' },
      { shape: { kind: 'box', size: [1.6, 0.2, 1.9], r: 0.06 }, at: [0, 0.24, 0.05], paint: 'sheet' },
      { shape: { kind: 'box', size: [1.68, 0.2, 1.3], r: 0.07 }, at: [0, 0.29, 0.38], paint: 'quilt' },
      { shape: { kind: 'box', size: [1.68, 0.06, 0.26], r: 0.03 }, at: [0, 0.46, -0.24], paint: 'fold' },
      { shape: { kind: 'box', size: [0.64, 0.13, 0.4], r: 0.06 }, at: [0.4, 0.42, -0.66], paint: 'pillow', mirrorX: true },
    ],
  },
};
