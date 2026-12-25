import type { FixedObject } from '../types.ts';

export const car: FixedObject = {
  name: '汽車',
  en: { name: 'Car' },
  rules: { id: 'car', size: [190, 400], top: 145, stand: false, blocksMove: true, look: 'car' },
  colours: ['#f0a35e', '#b96f35'],
  model: {
    colours: { body: '#f0a35e', roof: '#fff3dc', glass: '#9fc3d3', tyre: '#3a3840', lamp: '#fff7d6', back: '#e4615c' },
    parts: [
      { shape: { kind: 'box', size: [1.8, 0.6, 3.9], r: 0.16 }, at: [0, 0.26, 0], paint: 'body' },
      { shape: { kind: 'box', size: [1.6, 0.52, 2], r: 0.12, top: [0.14, 0.14, 0.3, 0.42] }, at: [0, 0.82, -0.25], paint: 'glass' },
      { shape: { kind: 'box', size: [1.3, 0.1, 1.24], r: 0.04 }, at: [0, 1.32, -0.3], paint: 'roof' },
      { shape: { kind: 'box', size: [0.2, 0.6, 0.66], r: 0.09 }, at: [0.84, 0, 1.2], paint: 'tyre', mirrorX: true },
      { shape: { kind: 'box', size: [0.2, 0.6, 0.66], r: 0.09 }, at: [0.84, 0, -1.2], paint: 'tyre', mirrorX: true },
      { shape: { kind: 'box', size: [0.34, 0.14, 0.08], r: 0.03 }, at: [0.58, 0.58, 1.93], paint: 'lamp', mirrorX: true },
      { shape: { kind: 'box', size: [0.34, 0.12, 0.08], r: 0.03 }, at: [0.58, 0.6, -1.93], paint: 'back', mirrorX: true },
    ],
  },
};
