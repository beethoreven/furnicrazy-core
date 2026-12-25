import type { FixedObject } from '../types.ts';

export const sliding_door: FixedObject = {
  name: '拉門',
  en: { name: 'Sliding door' },
  rules: {
    id: 'sliding_door',
    size: [180, 6],
    lengths: [80, 240],
    top: 210,
    stand: false,
    blocksMove: true,
    slides: { action: 'door.slide', leaves: 20 },
    look: 'sliding_door',
  },
  colours: ['#d9b98a', '#fffdf6'],
};
