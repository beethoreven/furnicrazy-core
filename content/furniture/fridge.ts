import type { Furniture } from '../types.ts';

export const fridge: Furniture = {
  id: 'fridge',
  name: '冰箱',
  ready: true,
  size: { width: 0.8, depth: 0.78, height: 1.8 },
  model: {
    colours: {
      shell: '#bfe3f2',
      door: '#e6f6fc',
      trim: '#5b7c99',
      grille: '#44576d',
      ice: '#ffffff',
      magnetA: '#ff7a59',
      magnetB: '#ffd166',
      magnetC: '#6bcb77',
    },
    joints: { door: { pivot: [-0.38, 0, 0.2] } },
    parts: [
      { shape: { kind: 'box', size: [0.78, 1.78, 0.58], r: 0.06, top: [0.03, 0.03, 0.02, 0.13] }, at: [0, 0, -0.09], paint: 'shell' },
      // sloped door: the top edge sits 13 cm further back than the bottom edge, so it is visible from straight above
      { shape: { kind: 'box', size: [0.78, 1.72, 0.12], r: 0.05, top: [0.03, 0.03, -0.12, 0.13] }, at: [0, 0.04, 0.27], paint: 'door', joint: 'door' },
      {
        shape: {
          kind: 'tube',
          r: 0.026,
          path: [
            [0.27, 0.66, 0.275],
            [0.27, 0.72, 0.325],
            [0.27, 0.95, 0.31],
            [0.27, 1.18, 0.29],
            [0.27, 1.24, 0.23],
          ],
        },
        paint: 'trim',
        joint: 'door',
      },
      {
        shape: {
          kind: 'tube',
          r: 0.026,
          path: [
            [0.27, 1.36, 0.22],
            [0.27, 1.41, 0.275],
            [0.27, 1.5, 0.268],
            [0.27, 1.59, 0.26],
            [0.27, 1.64, 0.2],
          ],
        },
        paint: 'trim',
        joint: 'door',
      },
      { shape: { kind: 'box', size: [0.1, 0.1, 0.03], r: 0.014 }, at: [-0.15, 1.45, 0.215], rot: [-4, 0, 10], paint: 'magnetA', joint: 'door', outline: false },
      { shape: { kind: 'ball', size: [0.09, 0.09, 0.04] }, at: [-0.02, 1.25, 0.24], paint: 'magnetB', joint: 'door', outline: false },
      {
        shape: { kind: 'box', size: [0.09, 0.09, 0.03], r: 0.014 },
        at: [-0.2, 1.08, 0.255],
        rot: [-4, 0, -14],
        paint: 'magnetC',
        joint: 'door',
        outline: false,
      },
      // top face: cooling grille along the back edge and a raised snow star, so the top alone says "fridge"
      { shape: { kind: 'box', size: [0.6, 0.02, 0.025], r: 0.01 }, at: [0, 1.775, -0.3], paint: 'grille', outline: false },
      { shape: { kind: 'box', size: [0.6, 0.02, 0.025], r: 0.01 }, at: [0, 1.775, -0.25], paint: 'grille', outline: false },
      { shape: { kind: 'box', size: [0.34, 0.025, 0.045], r: 0.012 }, at: [0, 1.775, -0.08], paint: 'ice', outline: false },
      { shape: { kind: 'box', size: [0.34, 0.025, 0.045], r: 0.012 }, at: [0, 1.775, -0.08], rot: [0, 60, 0], paint: 'ice', outline: false },
      { shape: { kind: 'box', size: [0.34, 0.025, 0.045], r: 0.012 }, at: [0, 1.775, -0.08], rot: [0, 120, 0], paint: 'ice', outline: false },
    ],
    sockets: { tell: { at: [0, 1.72, 0.1], size: 0.12, gap: 0.42 } },
    motions: { move: { clip: 'waddle', amp: 0.7 }, attack: { clip: 'door-slam' } },
  },
  clips: {
    'door-slam': {
      clock: 'action',
      tracks: [
        {
          on: 'door',
          ch: 'ry',
          keys: [
            [0, 0],
            [1, -115, 'out'],
            [1.6, 0, 'in'],
          ],
        },
        {
          on: 'root',
          ch: 'ry',
          keys: [
            [0, 0],
            [1, 18, 'out'],
            [1.6, -16, 'in'],
            [3, 0, 'inOut'],
          ],
        },
        {
          on: 'root',
          ch: 'squash',
          keys: [
            [1.5, 0],
            [1.75, -0.12, 'out'],
            [3, 0, 'back'],
          ],
        },
      ],
    },
  },
  jump: { height: 0.07, seconds: 0.45 },
  attack: {
    // swings its door
    cooldown: 1.5,
    phases: [
      { name: 'windup', seconds: 0.5, move: 0.3 },
      {
        name: 'active',
        seconds: 0.25,
        move: 0,
        each: [{ use: 'attack.hit', with: { area: { kind: 'sweep', length: 1.2, half: 0.08, from: -1.4, to: 1.4 }, damage: 20, knock: 100 } }],
      },
      { name: 'recovery', seconds: 0.45, move: 0.3 },
    ],
  },
};
