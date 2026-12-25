import type { FixedObject } from '../types.ts';

export const counter: FixedObject = {
  name: '流理台',
  en: { name: 'Counter' },
  rules: { id: 'counter', size: [240, 60], lengths: [60, 480], top: 90, stand: true, blocksMove: true, look: 'counter' },
  colours: ['#f7c98f', '#c98a50'],
  patches: [
    [0.06, 0.18, 0.2, 0.82, '#9fb4bd'],
    [0.075, 0.26, 0.185, 0.74, '#cfdde2', 0.006], // sink
    [0.3, 0.16, 0.5, 0.84, '#4d4a52'],
    [0.32, 0.28, 0.39, 0.72, '#f08a5d', 0.006],
    [0.41, 0.28, 0.48, 0.72, '#6d6a72', 0.006], // stove
  ],
};
