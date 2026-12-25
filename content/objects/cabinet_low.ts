import type { FixedObject } from '../types.ts';

export const cabinet_low: FixedObject = {
  name: '矮櫃',
  en: { name: 'Low cabinet' },
  rules: { id: 'cabinet_low', size: [120, 40], top: 90, stand: false, blocksMove: true, look: 'cabinet_low' },
  colours: ['#c98d5e', '#8f5d38'],
  patches: [
    [0.04, 0.1, 0.49, 0.9, '#d9a274'],
    [0.51, 0.1, 0.96, 0.9, '#d9a274'],
  ],
};
