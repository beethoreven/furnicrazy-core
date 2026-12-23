import type { Furniture } from '../types.ts';

export const pouf: Furniture = {
  id: 'pouf',
  name: '圓凳',
  ready: true,
  size: { width: 0.6, depth: 0.6, height: 0.4 },
  model: {
    colours: { side: '#8e7cc3', top: '#b4a4e0', trim: '#fff3dc', button: '#ffd166' },
    parts: [
      { shape: { kind: 'cyl', r: 0.29, h: 0.3, bevel: 0.07 }, at: [0, 0, 0], paint: 'side' },
      { shape: { kind: 'cyl', r: 0.3, h: 0.05, bevel: 0.022 }, at: [0, 0.27, 0], paint: 'trim' },
      { shape: { kind: 'cyl', r: 0.275, rTop: 0.22, h: 0.09, bevel: 0.035 }, at: [0, 0.3, 0], paint: 'top' },
      { shape: { kind: 'cyl', r: 0.045, h: 0.025, bevel: 0.01 }, at: [0, 0.38, -0.06], paint: 'button', outline: false },
    ],
    sockets: { tell: { at: [0, 0.35, 0.13], size: 0.085, gap: 0.2 } },
    motions: { move: { clip: 'hop' }, attack: { clip: 'bounce' }, skill: { clip: 'spring' } },
  },
  clips: {
    bounce: {
      clock: 'action',
      tracks: [
        {
          on: 'root',
          ch: 'y',
          keys: [
            [0, 0],
            [1, 0.1, 'out'],
            [1.5, 0.5, 'out'],
            [2, 0, 'in'],
          ],
        },
        {
          on: 'root',
          ch: 'squash',
          keys: [
            [0, 0],
            [0.8, -0.3, 'out'],
            [1.3, 0.2, 'out'],
            [2, 0],
            [2.2, -0.25, 'out'],
            [3, 0, 'back'],
          ],
        },
      ],
    },
    spring: {
      clock: 'action',
      tracks: [
        {
          on: 'root',
          ch: 'y',
          keys: [
            [0, 0],
            [1, 0],
            [1.5, 0.9, 'out'],
            [2, 0, 'in'],
          ],
        },
        {
          on: 'root',
          ch: 'squash',
          keys: [
            [0, 0],
            [0.9, -0.45, 'out'],
            [1.2, 0.35, 'out'],
            [2, 0],
            [2.2, -0.3, 'out'],
            [3, 0, 'back'],
          ],
        },
      ],
    },
  },
  jump: { height: 0.2, seconds: 0.4 },
  attack: {
    // bounces into things
    cooldown: 1.5,
    phases: [
      { name: 'windup', seconds: 0.5, move: 0.3 },
      { name: 'active', seconds: 0.3, move: 0, dash: 6, each: [{ use: 'attack.hit', with: { area: { kind: 'around', grow: 0.08 }, damage: 20, knock: 60 } }] },
      { name: 'recovery', seconds: 0.35, move: 0.3 },
    ],
  },
  skill: {
    // springs high enough to land on a counter without stairs
    cooldown: 6,
    phases: [
      { name: 'windup', seconds: 0.5, move: 0 },
      { name: 'active', seconds: 0.55, move: 1.2, enter: [{ use: 'self.stepUp', with: { to: 1 } }], exit: [{ use: 'self.stepUp' }] },
      { name: 'recovery', seconds: 0.25, move: 0.3 },
    ],
  },
};
