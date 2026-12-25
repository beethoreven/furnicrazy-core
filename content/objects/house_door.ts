import type { FixedObject } from '../types.ts';

export const house_door: FixedObject = {
  name: '大門',
  en: { name: 'Front door' },
  rules: { id: 'house_door', size: [100, 14], top: 210, stand: false, blocksMove: true, look: 'house_door' },
  colours: ['#8fc1bd', '#5f9591'],
};
