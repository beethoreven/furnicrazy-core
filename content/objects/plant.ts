import type { FixedObject } from '../types.ts';

export const plant: FixedObject = {
  name: '盆栽',
  en: { name: 'Potted plant' },
  rules: { id: 'plant', size: [60, 60], top: 130, stand: false, blocksMove: true, look: 'plant' },
  colours: ['#7fb069', '#5d8a4c'],
  model: {
    colours: { pot: '#d98e6a', soil: '#7d5a42', leaf: '#7fb069', light: '#9ccb82' },
    parts: [
      { shape: { kind: 'cyl', r: 0.18, rTop: 0.25, h: 0.4 }, paint: 'pot' },
      { shape: { kind: 'cyl', r: 0.22, h: 0.03 }, at: [0, 0.38, 0], paint: 'soil' },
      { shape: { kind: 'ball', size: [0.56, 0.72, 0.56] }, at: [0, 0.42, 0], paint: 'leaf' },
      { shape: { kind: 'ball', size: [0.4, 0.42, 0.4] }, at: [0.06, 0.86, 0.04], paint: 'light' },
    ],
  },
};
