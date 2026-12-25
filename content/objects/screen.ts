import type { FixedObject } from '../types.ts';

export const screen: FixedObject = {
  name: '屏風',
  en: { name: 'Folding screen' },
  rules: { id: 'screen', size: [180, 20], top: 170, stand: false, blocksMove: true, look: 'screen' },
  colours: ['#c99a5e', '#f3e6c8'],
  model: {
    colours: { frame: '#b07a45', paper: '#f7ecd2', gold: '#edcb7a', flower: '#e98b8b' },
    parts: [-0.67, -0.225, 0.225, 0.67].flatMap((x, i) => [
      { shape: { kind: 'box' as const, size: [0.46, 1.7, 0.05] as const, r: 0.012 }, at: [x, 0, 0] as const, rot: [0, i % 2 ? 14 : -14, 0] as const, paint: 'frame' },
      { shape: { kind: 'box' as const, size: [0.38, 1.5, 0.07] as const, r: 0.012 }, at: [x, 0.1, 0] as const, rot: [0, i % 2 ? 14 : -14, 0] as const, paint: i % 2 ? 'gold' : 'paper' },
    ]), // prettier-ignore
  },
};
