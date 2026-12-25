import type { FixedObject } from '../types.ts';

export const wardrobe: FixedObject = {
  name: '衣櫃',
  en: { name: 'Wardrobe' },
  rules: { id: 'wardrobe', size: [180, 60], lengths: [100, 300], top: 210, stand: false, blocksMove: true, look: 'wardrobe' },
  colours: ['#c79a72', '#96694a'],
  patches: [
    [0.03, 0.1, 0.485, 0.9, '#d6ab84'],
    [0.515, 0.1, 0.97, 0.9, '#d6ab84'],
  ],
};
