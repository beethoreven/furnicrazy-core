import type { FixedObject } from '../types.ts';

export const bathtub: FixedObject = {
  name: '浴缸',
  en: { name: 'Bathtub' },
  rules: { id: 'bathtub', size: [180, 90], top: 58, stand: false, blocksMove: true, look: 'bathtub' },
  colours: ['#ffffff', '#cfdde2'],
  model: {
    colours: { tub: '#ffffff', water: '#9bd3e6', foam: '#f2fbff', tap: '#aab7bd', duck: '#ffd166', beak: '#f08a5d' },
    parts: [
      { shape: { kind: 'box', size: [1.8, 0.55, 0.9], r: 0.12 }, paint: 'tub' },
      { shape: { kind: 'box', size: [1.54, 0.03, 0.66], r: 0.012 }, at: [0, 0.535, 0], paint: 'water' },
      { shape: { kind: 'ball', size: [0.34, 0.1, 0.3] }, at: [0.45, 0.53, 0.1], paint: 'foam' },
      { shape: { kind: 'ball', size: [0.24, 0.08, 0.22] }, at: [0.28, 0.53, -0.14], paint: 'foam' },
      { shape: { kind: 'box', size: [0.08, 0.08, 0.2], r: 0.02 }, at: [-0.84, 0.54, 0], paint: 'tap' },
      { shape: { kind: 'ball', size: [0.18, 0.12, 0.13] }, at: [-0.2, 0.54, 0.08], paint: 'duck' },
      { shape: { kind: 'ball', size: [0.1, 0.09, 0.1] }, at: [-0.27, 0.6, 0.08], paint: 'duck' },
      { shape: { kind: 'box', size: [0.05, 0.02, 0.05], r: 0.008 }, at: [-0.33, 0.63, 0.08], paint: 'beak' },
    ],
  },
};
