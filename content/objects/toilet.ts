import type { FixedObject } from '../types.ts';

export const toilet: FixedObject = {
  name: '馬桶',
  en: { name: 'Toilet' },
  rules: { id: 'toilet', size: [50, 75], top: 70, stand: false, blocksMove: true, look: 'toilet' },
  colours: ['#ffffff', '#cfdde2'],
  model: {
    colours: { white: '#ffffff', seat: '#e4eef1', water: '#9bd3e6', button: '#aab7bd' },
    parts: [
      { shape: { kind: 'box', size: [0.48, 0.7, 0.2], r: 0.04 }, at: [0, 0, -0.27], paint: 'white' },
      { shape: { kind: 'cyl', r: 0.17, rTop: 0.23, h: 0.4 }, at: [0, 0, 0.12], paint: 'white' },
      { shape: { kind: 'cyl', r: 0.23, h: 0.05 }, at: [0, 0.4, 0.13], paint: 'seat' },
      { shape: { kind: 'cyl', r: 0.14, h: 0.02 }, at: [0, 0.44, 0.14], paint: 'water' },
      { shape: { kind: 'box', size: [0.12, 0.02, 0.06], r: 0.008 }, at: [0, 0.7, -0.27], paint: 'button' },
    ],
  },
};
