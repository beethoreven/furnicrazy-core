import type { FixedObject } from '../types.ts';

export const rock: FixedObject = {
  name: '大石頭',
  en: { name: 'Boulder' },
  rules: { id: 'rock', size: [130, 90], top: 70, stand: false, blocksMove: true, look: 'rock' },
  colours: ['#b5b7b2', '#83867f'],
  model: {
    colours: { grey: '#a7aaa3', light: '#c2c5bd', moss: '#93b87a' },
    parts: [
      { shape: { kind: 'ball', size: [1.24, 0.9, 0.88] }, at: [0, -0.24, 0], paint: 'grey' },
      { shape: { kind: 'ball', size: [0.66, 0.6, 0.6] }, at: [0.24, 0.08, -0.06], paint: 'light' },
      { shape: { kind: 'ball', size: [0.44, 0.2, 0.34] }, at: [-0.26, 0.48, 0.1], paint: 'moss' },
    ],
  },
};
