import type { FixedObject } from '../types.ts';

/** Its crown reaches no farther than what others bump into, so that it hides nobody from above. */
export const tree: FixedObject = {
  name: '樹',
  en: { name: 'Tree' },
  rules: { id: 'tree', size: [110, 110], top: 230, stand: false, blocksMove: true, look: 'tree' },
  colours: ['#7cb067', '#4f7f45'],
  model: {
    colours: { trunk: '#a87850', low: '#5f9b55', crown: '#7cb067', light: '#9acb80', fruit: '#f3a15f' },
    parts: [
      { shape: { kind: 'cyl', r: 0.16, h: 1.1 }, paint: 'trunk' },
      { shape: { kind: 'ball', size: [1.1, 0.9, 1.1] }, at: [0, 0.85, 0], paint: 'low' },
      { shape: { kind: 'ball', size: [0.92, 0.8, 0.92] }, at: [0.03, 1.3, 0.02], paint: 'crown' },
      { shape: { kind: 'ball', size: [0.56, 0.48, 0.56] }, at: [0.08, 1.82, 0.05], paint: 'light' },
      { shape: { kind: 'ball', size: [0.12, 0.12, 0.12] }, at: [-0.3, 1.9, 0.12], paint: 'fruit' },
      { shape: { kind: 'ball', size: [0.12, 0.12, 0.12] }, at: [0.12, 1.86, -0.32], paint: 'fruit' },
      { shape: { kind: 'ball', size: [0.12, 0.12, 0.12] }, at: [0.34, 1.76, 0.26], paint: 'fruit' },
    ],
  },
};
