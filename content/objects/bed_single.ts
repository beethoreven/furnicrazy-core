import type { FixedObject } from '../types.ts';

export const bed_single: FixedObject = {
  name: '單人床',
  en: { name: 'Single bed' },
  rules: { id: 'bed_single', size: [110, 210], top: 60, stand: false, blocksMove: true, look: 'bed_single' },
  colours: ['#d8a977', '#a97a4d'],
  model: {
    colours: { wood: '#d8a977', sheet: '#fffaf0', quilt: '#e9a3a0', fold: '#f5cdc9', pillow: '#ffffff' },
    parts: [
      { shape: { kind: 'box', size: [1.1, 0.6, 0.1], r: 0.03 }, at: [0, 0, -1], paint: 'wood' },
      { shape: { kind: 'box', size: [1.06, 0.26, 1.96], r: 0.03 }, at: [0, 0, 0.05], paint: 'wood' },
      { shape: { kind: 'box', size: [1, 0.2, 1.9], r: 0.06 }, at: [0, 0.24, 0.05], paint: 'sheet' },
      { shape: { kind: 'box', size: [1.08, 0.2, 1.3], r: 0.07 }, at: [0, 0.29, 0.38], paint: 'quilt' },
      { shape: { kind: 'box', size: [1.08, 0.06, 0.26], r: 0.03 }, at: [0, 0.46, -0.24], paint: 'fold' },
      { shape: { kind: 'box', size: [0.66, 0.13, 0.4], r: 0.06 }, at: [0, 0.42, -0.66], paint: 'pillow' },
    ],
  },
};
