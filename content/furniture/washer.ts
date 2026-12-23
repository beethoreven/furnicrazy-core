import type { Furniture } from '../types.ts';

export const washer: Furniture = {
  id: 'washer',
  name: '洗衣機',
  ready: false,
  size: { width: 0.64, depth: 0.66, height: 0.9 },
  model: {
    colours: {
      shell: '#f4f1ea',
      panel: '#5c6f9c',
      knob: '#ffd166',
      drawer: '#dfe6f2',
      ring: '#8d99ae',
      glass: '#8fd3e8',
      foam: '#ffffff',
      foot: '#4a4e69',
      light: '#6bcb77',
    },
    joints: { door: { pivot: [-0.2, 0.42, 0.3] }, drum: { pivot: [0, 0.42, 0.25] } },
    parts: [
      { shape: { kind: 'box', size: [0.62, 0.84, 0.56], r: 0.05, top: [0.02, 0.02, 0.01, 0.1] }, at: [0, 0.04, -0.04], paint: 'shell' },
      { shape: { kind: 'cyl', r: 0.035, h: 0.05 }, at: [0.24, 0, 0.18], paint: 'foot', mirrorX: true, outline: false },
      // the control strip lies on the top, along the front edge, so it reads from straight above
      { shape: { kind: 'box', size: [0.56, 0.03, 0.13], r: 0.012 }, at: [0, 0.865, 0.06], paint: 'panel' },
      { shape: { kind: 'cyl', r: 0.045, h: 0.03, bevel: 0.01 }, at: [0.18, 0.88, 0.06], paint: 'knob', outline: false },
      { shape: { kind: 'box', size: [0.17, 0.014, 0.075], r: 0.006 }, at: [-0.17, 0.885, 0.06], paint: 'drawer', outline: false },
      { shape: { kind: 'cyl', r: 0.014, h: 0.012, bevel: 0.004 }, at: [0.02, 0.888, 0.06], paint: 'light', outline: false },
      { shape: { kind: 'cyl', r: 0.014, h: 0.012, bevel: 0.004 }, at: [0.07, 0.888, 0.06], paint: 'knob', outline: false },
      // a folded towel, off centre
      { shape: { kind: 'box', size: [0.3, 0.035, 0.2], r: 0.016 }, at: [-0.08, 0.868, -0.16], rot: [0, 9, 0], paint: 'glass' },
      { shape: { kind: 'box', size: [0.3, 0.012, 0.045], r: 0.005 }, at: [-0.08, 0.894, -0.16], rot: [0, 9, 0], paint: 'foam', outline: false },
      { shape: { kind: 'cyl', r: 0.215, h: 0.05, bevel: 0.02 }, at: [0, 0.42, 0.24], rot: [83, 0, 0], paint: 'ring', joint: 'door' },
      { shape: { kind: 'ball', size: [0.31, 0.31, 0.09] }, at: [0, 0.265, 0.283], rot: [-7, 0, 0], paint: 'glass', joint: 'door', outline: false },
    ],
  },
};
