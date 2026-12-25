import type { FixedObject } from '../types.ts';

export const altar: FixedObject = {
  name: '供桌',
  en: { name: 'Altar table' },
  rules: { id: 'altar', size: [260, 70], top: 115, stand: false, blocksMove: true, look: 'altar' },
  colours: ['#b4493c', '#7f2f27'],
  model: {
    colours: { red: '#b4493c', dark: '#7f2f27', gold: '#f0c35a', cloth: '#e8695a', jar: '#9ec5c9', flower: '#f7a7b5', leaf: '#7fae67' },
    parts: [
      { shape: { kind: 'box', size: [2.5, 0.1, 0.66], r: 0.03 }, at: [0, 0.94, 0], paint: 'red' },
      { shape: { kind: 'box', size: [2.6, 0.06, 0.7], r: 0.02 }, at: [0, 1.02, 0], paint: 'dark' },
      { shape: { kind: 'box', size: [0.12, 0.95, 0.5], r: 0.02 }, at: [1.1, 0, 0], paint: 'dark', mirrorX: true },
      { shape: { kind: 'box', size: [2, 0.5, 0.04], r: 0.01 }, at: [0, 0.45, 0.3], paint: 'cloth' },
      { shape: { kind: 'cyl', r: 0.14, rTop: 0.17, h: 0.1 }, at: [0, 1.05, 0], paint: 'gold' },
      { shape: { kind: 'cyl', r: 0.07, h: 0.1 }, at: [0.75, 1.05, 0], paint: 'jar', mirrorX: true },
      { shape: { kind: 'ball', size: [0.24, 0.12, 0.24] }, at: [0.75, 1.13, 0], paint: 'flower', mirrorX: true },
    ],
  },
};
