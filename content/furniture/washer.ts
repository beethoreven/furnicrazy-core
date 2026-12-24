import type { Furniture, Track } from '../types.ts';

/** They fly `metres` ahead from `start` on, growing on the way, and burst. */
const bubbles = (joint: string, start: number, metres: number): Track[] => [
  {
    on: joint,
    ch: 'z',
    keys: [
      [start, 0],
      [2, metres, 'out'],
    ],
  },
  {
    on: joint,
    ch: 'scale',
    keys: [
      [start, 0],
      [2, 0.7, 'out'],
      [2.2, 1],
      [2.35, -0.99, 'in'],
    ],
  },
];

export const washer: Furniture = {
  id: 'washer',
  name: '洗衣機',
  ready: true,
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
    joints: {
      door: { pivot: [-0.2, 0.42, 0.3] },
      // bubbles, inside the drum until they are sprayed
      near: { pivot: [0, 0.42, 0] },
      middle: { pivot: [0, 0.42, 0] },
      far: { pivot: [0, 0.42, 0] },
    },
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
      { shape: { kind: 'ball', size: [0.24, 0.24, 0.3] }, at: [0.02, 0.32, 0], paint: 'foam', joint: 'near' },
      { shape: { kind: 'ball', size: [0.13, 0.13, 0.13] }, at: [-0.12, 0.38, 0.08], paint: 'glass', joint: 'near' },
      { shape: { kind: 'ball', size: [0.22, 0.22, 0.28] }, at: [-0.03, 0.32, 0], paint: 'glass', joint: 'middle' },
      { shape: { kind: 'ball', size: [0.15, 0.15, 0.15] }, at: [0.12, 0.38, 0.06], paint: 'foam', joint: 'middle' },
      { shape: { kind: 'ball', size: [0.2, 0.2, 0.2] }, at: [0.03, 0.32, 0], paint: 'foam', joint: 'far' },
      { shape: { kind: 'ball', size: [0.12, 0.12, 0.12] }, at: [-0.1, 0.38, -0.05], paint: 'glass', joint: 'far' },
    ],
    sockets: { tell: { at: [0, 0.83, 0.17], size: 0.11, gap: 0.3 } },
    motions: { move: { clip: 'waddle', amp: 0.8 }, attack: { clip: 'spin' }, skill: { clip: 'spray' } },
  },
  clips: {
    // Rocks to and fro, turns three times with its door flung open, and is still unsteady afterwards.
    spin: {
      clock: 'action',
      tracks: [
        {
          on: 'door',
          ch: 'ry',
          keys: [
            [0.7, 0],
            [1.05, -110, 'out'],
            [2, -110],
            [2.5, 0, 'in'],
          ],
        },
        {
          on: 'root',
          ch: 'ry',
          keys: [
            [0, 0],
            [0.2, 9, 'inOut'],
            [0.4, -11, 'inOut'],
            [0.6, 14, 'inOut'],
            [1, -45, 'inOut'],
            [2, 1080],
            [2.4, 1105, 'out'],
            [3, 1080, 'inOut'],
          ],
        },
        {
          on: 'root',
          ch: 'rz',
          keys: [
            [2, 0],
            [2.2, 10, 'out'],
            [2.45, -8, 'inOut'],
            [2.7, 4, 'inOut'],
            [3, 0, 'inOut'],
          ],
        },
        {
          on: 'root',
          ch: 'squash',
          keys: [
            [0, 0],
            [0.9, -0.16, 'out'],
            [1.15, 0.12, 'out'],
            [2, 0.1],
            [2.25, -0.12, 'out'],
            [3, 0, 'back'],
          ],
        },
      ],
    },
    // Opens the door and shoots out bubbles, the first ones farthest.
    spray: {
      clock: 'action',
      tracks: [
        {
          on: 'door',
          ch: 'ry',
          keys: [
            [0, 0],
            [0.6, -118, 'out'],
            [2.3, -118],
            [2.8, 0, 'in'],
          ],
        },
        {
          on: 'root',
          ch: 'rx',
          keys: [
            [0, 0],
            [1, -9, 'out'],
            [1.2, 7, 'out'],
            [2, 4],
            [3, 0, 'inOut'],
          ],
        },
        {
          on: 'root',
          ch: 'squash',
          keys: [
            [0, 0],
            [1, -0.14, 'inOut'],
            [1.2, 0.12, 'out'],
            [3, 0, 'back'],
          ],
        },
        ...bubbles('far', 1, 3.05),
        ...bubbles('middle', 1.12, 2.15),
        ...bubbles('near', 1.24, 1.25),
      ],
    },
  },
  attack: {
    about: '脫水，轉著圈撞開四周',
    cooldown: 1.5,
    phases: [
      { name: 'windup', seconds: 0.5, move: 0.4 },
      {
        name: 'active',
        seconds: 0.7,
        move: 0.8,
        each: [{ use: 'attack.hit', with: { area: { kind: 'around', grow: 0.3 }, damage: 20, knock: 120 } }],
      },
      { name: 'recovery', seconds: 0.6, move: 0.2 },
    ],
  },
  skill: {
    about: '打開門噴出一道泡泡水，又細又遠',
    cooldown: 6,
    phases: [
      { name: 'windup', seconds: 0.6, move: 0.2 },
      {
        name: 'active',
        seconds: 0.3,
        move: 0,
        anchored: true,
        each: [{ use: 'attack.hit', with: { area: { kind: 'cone', range: 3.2, cosine: 0.98 }, damage: 20, knock: 168 } }],
      },
      { name: 'recovery', seconds: 0.6, move: 0.3 },
    ],
  },
};
