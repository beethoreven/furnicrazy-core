import type { Furniture } from '../types.ts';

export const sofa: Furniture = {
  id: 'sofa',
  name: '沙發',
  ready: true,
  size: { width: 1.9, depth: 0.95, height: 0.82 },
  model: {
    colours: { frame: '#e0605e', cushion: '#f58a7e', pillowA: '#ffd166', pillowB: '#fff3dc', leg: '#7a5542', seam: '#c94f50' },
    joints: { seats: { pivot: [0, 0.3, 0.08] }, back: { pivot: [0, 0.3, -0.3] } },
    parts: [
      { shape: { kind: 'box', size: [1.84, 0.3, 0.86], r: 0.07 }, at: [0, 0.08, 0], paint: 'frame' },
      { shape: { kind: 'cyl', r: 0.04, h: 0.1 }, at: [0.8, 0, 0.36], paint: 'leg', mirrorX: true, outline: false },
      { shape: { kind: 'box', size: [1.84, 0.74, 0.27], r: 0.11, top: [0.05, 0.05, 0, 0.06] }, at: [0, 0.08, -0.335], paint: 'frame', joint: 'back' },
      { shape: { kind: 'box', size: [0.27, 0.54, 0.9], r: 0.11, top: [0.02, 0.02, 0, 0.05] }, at: [0.8, 0.08, 0.02], paint: 'frame', mirrorX: true },
      { shape: { kind: 'box', size: [0.65, 0.17, 0.62], r: 0.07 }, at: [0.33, 0.34, 0.13], paint: 'cushion', joint: 'seats', mirrorX: true },
      { shape: { kind: 'box', size: [0.36, 0.13, 0.36], r: 0.06 }, at: [0.42, 0.56, -0.02], rot: [38, 14, 0], paint: 'pillowA', joint: 'seats' },
      { shape: { kind: 'box', size: [0.33, 0.13, 0.33], r: 0.06 }, at: [-0.44, 0.56, -0.03], rot: [38, -18, 0], paint: 'pillowB', joint: 'seats' },
    ],
    sockets: { tell: { at: [0, 0.78, -0.33], size: 0.13, gap: 0.42 } },
    motions: { move: { clip: 'waddle' }, attack: { clip: 'belly-flop' } },
  },
  clips: {
    'belly-flop': {
      clock: 'action',
      tracks: [
        {
          on: 'root',
          ch: 'y',
          keys: [
            [0, 0],
            [1, 0.9, 'out'],
            [1.5, 0, 'in'],
            [3, 0],
          ],
        },
        {
          on: 'root',
          ch: 'rx',
          keys: [
            [0, 0],
            [1, -18, 'out'],
            [1.5, 0, 'in'],
          ],
        },
        {
          on: 'root',
          ch: 'squash',
          keys: [
            [0, 0],
            [0.2, -0.15, 'out'],
            [1, 0.1],
            [1.5, 0.05],
            [1.7, -0.35, 'out'],
            [3, 0, 'back'],
          ],
        },
        {
          on: 'seats',
          ch: 'y',
          keys: [
            [1.5, 0],
            [1.9, 0.12, 'out'],
            [2.6, 0, 'in'],
          ],
        },
      ],
    },
  },
  jump: { height: 0.08, seconds: 0.45 },
  attack: {
    // throws itself forward
    cooldown: 1.5,
    phases: [
      { name: 'windup', seconds: 0.5, move: 0 },
      { name: 'active', seconds: 0.35, move: 0, dash: 6, each: [{ use: 'attack.hit', with: { area: { kind: 'around', grow: 0.1 }, damage: 20, knock: 100 } }] },
      { name: 'recovery', seconds: 0.6, move: 0 },
    ],
  },
};
