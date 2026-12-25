import type { Furniture, Part } from '../types.ts';

export const pouf: Furniture = {
  id: 'pouf',
  name: '圓凳',
  en: { name: 'Pouf' },
  ready: true,
  size: { width: 0.6, depth: 0.6, height: 0.4 },
  model: {
    colours: { side: '#8e7cc3', top: '#b4a4e0', trim: '#fff3dc', button: '#ffd166', dust: '#fff4dc' },
    // clouds of dust in a ring, inside until it lands
    joints: { dust: { pivot: [0, 0.03, 0] } },
    parts: [
      { shape: { kind: 'cyl', r: 0.29, h: 0.3, bevel: 0.07 }, at: [0, 0, 0], paint: 'side' },
      { shape: { kind: 'cyl', r: 0.3, h: 0.05, bevel: 0.022 }, at: [0, 0.27, 0], paint: 'trim' },
      { shape: { kind: 'cyl', r: 0.275, rTop: 0.22, h: 0.09, bevel: 0.035 }, at: [0, 0.3, 0], paint: 'top' },
      { shape: { kind: 'cyl', r: 0.045, h: 0.025, bevel: 0.01 }, at: [0, 0.38, -0.06], paint: 'button', outline: false },
      ...Array.from({ length: 10 }, (_, i): Part => {
        const angle = (i / 10) * 2 * Math.PI;
        return {
          shape: { kind: 'ball', size: [0.09, 0.06, 0.09] },
          at: [Math.cos(angle) * 0.2, 0.03, Math.sin(angle) * 0.2],
          paint: 'dust',
          joint: 'dust',
          outline: false,
        };
      }),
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
    // Up, down with a thump, and dust all around as far as the thump goes.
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
            [2.5, -0.5, 'out'],
            [3.2, 0.12, 'inOut'],
            [4, 0, 'back'],
          ],
        },
        {
          on: 'dust',
          ch: 'scale',
          keys: [
            [2, 0],
            [2.9, 0.22, 'out'],
            [3, 0.22],
            [3.5, -0.99, 'in'],
            [4, -0.99],
          ],
        },
        {
          on: 'dust',
          ch: 'scale',
          of: 'reach',
          keys: [
            [2, 0],
            [2.9, 4.1, 'out'],
            [3, 4.1],
            [3.5, 0, 'in'],
          ],
        },
      ],
    },
  },
  attack: {
    about: '彈出去撞',
    en: { about: 'Springs forward and rams' },
    cooldown: 1.5,
    phases: [
      { name: 'windup', seconds: 0.5, move: 0.3 },
      { name: 'active', seconds: 0.3, move: 0, dash: 6, each: [{ use: 'attack.hit', with: { area: { kind: 'around', grow: 0.08 }, damage: 20, knock: 60 } }] },
      { name: 'recovery', seconds: 0.35, move: 0.3 },
    ],
  },
  skill: {
    about: '高高彈起，落地震傷周圍，也跳得上流理台',
    en: { about: 'Bounces high and shakes everything around when it lands; also gets onto counters' },
    cooldown: 6,
    phases: [
      { name: 'windup', seconds: 0.5, move: 0 },
      { name: 'air', seconds: 0.55, move: 1.2, enter: [{ use: 'self.stepUp', with: { to: 1 } }], exit: [{ use: 'self.stepUp' }] },
      {
        name: 'land',
        seconds: 0.1,
        move: 0,
        anchored: true,
        each: [{ use: 'attack.hit', with: { area: { kind: 'around', grow: 0.6 }, damage: 20, knock: 144 } }],
      },
      { name: 'recovery', seconds: 0.3, move: 0.3 },
    ],
  },
};
