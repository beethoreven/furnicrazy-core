import type { FixedObject } from '../types.ts';

export const well: FixedObject = {
  name: '水井',
  en: { name: 'Well' },
  rules: { id: 'well', size: [120, 120], top: 80, stand: false, blocksMove: true, look: 'well' },
  colours: ['#c2c3bd', '#93968f'],
  model: {
    colours: { stone: '#c2c3bd', rim: '#dcdcd4', deep: '#3f5a66', wood: '#a87850', bucket: '#c98d5e' },
    parts: [
      { shape: { kind: 'cyl', r: 0.58, h: 0.7 }, paint: 'stone' },
      { shape: { kind: 'cyl', r: 0.6, h: 0.08 }, at: [0, 0.68, 0], paint: 'rim' },
      { shape: { kind: 'cyl', r: 0.44, h: 0.03 }, at: [0, 0.745, 0], paint: 'deep' },
      { shape: { kind: 'box', size: [1.16, 0.05, 0.12], r: 0.02 }, at: [0, 0.76, 0.08], paint: 'wood' },
      { shape: { kind: 'cyl', r: 0.12, rTop: 0.15, h: 0.1 }, at: [0.3, 0.78, -0.18], paint: 'bucket' },
    ],
  },
};
