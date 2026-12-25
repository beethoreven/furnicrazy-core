import type { Furniture } from '../types.ts';

export const sofa: Furniture = {
  id: 'sofa',
  name: '單人座沙發',
  en: { name: 'Armchair' },
  ready: true,
  size: { width: 1, depth: 0.95, height: 0.82 },
  model: {
    colours: { frame: '#e0605e', cushion: '#f58a7e', pillow: '#ffd166', button: '#fff3dc', leg: '#7a5542' },
    joints: {
      seats: { pivot: [0, 0.3, 0.08] },
      back: { pivot: [0, 0.3, -0.3] },
      // carries the pillow around the whole sofa
      swing: { pivot: [0, 0.57, 0] },
      pillow: { pivot: [0.03, 0.62, 0], parent: 'swing' },
    },
    parts: [
      { shape: { kind: 'box', size: [0.94, 0.3, 0.86], r: 0.07 }, at: [0, 0.08, 0], paint: 'frame' },
      { shape: { kind: 'cyl', r: 0.04, h: 0.1 }, at: [0.38, 0, 0.36], paint: 'leg', mirrorX: true, outline: false },
      { shape: { kind: 'box', size: [0.94, 0.74, 0.27], r: 0.11, top: [0.04, 0.04, 0, 0.06] }, at: [0, 0.08, -0.335], paint: 'frame', joint: 'back' },
      { shape: { kind: 'box', size: [0.22, 0.54, 0.9], r: 0.1, top: [0.02, 0.02, 0, 0.05] }, at: [0.385, 0.08, 0.02], paint: 'frame', mirrorX: true },
      { shape: { kind: 'box', size: [0.55, 0.18, 0.64], r: 0.07 }, at: [0, 0.34, 0.13], paint: 'cushion', joint: 'seats' },
      { shape: { kind: 'box', size: [0.36, 0.13, 0.36], r: 0.06 }, at: [0.03, 0.57, -0.02], rot: [38, 12, 0], paint: 'pillow', joint: 'pillow' },
      { shape: { kind: 'cyl', r: 0.05, h: 0.02 }, at: [0.03, 0.66, 0.05], rot: [38, 12, 0], paint: 'button', joint: 'pillow', outline: false },
    ],
    sockets: { tell: { at: [0, 0.78, -0.33], size: 0.12, gap: 0.3 } },
    motions: { move: { clip: 'waddle' }, attack: { clip: 'belly-flop' }, skill: { clip: 'pillow-whirl' } },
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
        {
          on: 'pillow',
          ch: 'y',
          keys: [
            [1.5, 0],
            [2, 0.3, 'out'],
            [2.7, 0, 'in'],
          ],
        },
      ],
    },
    // The pillow leaves over the back, where the sweep of the rules begins, and goes once around.
    'pillow-whirl': {
      clock: 'action',
      tracks: [
        {
          on: 'pillow',
          ch: 'y',
          keys: [
            [0, 0],
            [0.6, 0.4, 'out'],
            [2, 0.1],
            [2.4, 0.4, 'out'],
            [3, 0, 'in'],
          ],
        },
        {
          on: 'pillow',
          ch: 'z',
          keys: [
            [0.4, 0],
            [1, -1.1, 'inOut'],
            [2, -1.1],
            [2.7, 0, 'inOut'],
          ],
        },
        {
          on: 'pillow',
          ch: 'scale',
          keys: [
            [0.4, 0],
            [1, 0.5, 'out'],
            [2, 0.5],
            [2.7, 0, 'inOut'],
          ],
        },
        {
          on: 'swing',
          ch: 'ry',
          keys: [
            [1, 0],
            [2, -360],
          ],
        },
        {
          on: 'root',
          ch: 'ry',
          keys: [
            [0, 0],
            [1, 14, 'out'],
            [1.5, -14, 'inOut'],
            [2, 8, 'inOut'],
            [3, 0, 'inOut'],
          ],
        },
        {
          on: 'root',
          ch: 'squash',
          keys: [
            [0, 0],
            [0.9, -0.16, 'out'],
            [1.2, 0.1, 'out'],
            [2, 0.05],
            [3, 0, 'back'],
          ],
        },
      ],
    },
  },
  attack: {
    about: '整張往前撲',
    en: { about: 'Pounces forward with its whole weight' },
    cooldown: 1.5,
    phases: [
      { name: 'windup', seconds: 0.5, move: 0 },
      { name: 'active', seconds: 0.35, move: 0, dash: 6, each: [{ use: 'attack.hit', with: { area: { kind: 'around', grow: 0.1 }, damage: 20, knock: 100 } }] },
      { name: 'recovery', seconds: 0.6, move: 0 },
    ],
  },
  skill: {
    about: '抓著抱枕甩一整圈',
    en: { about: 'Swings a cushion all the way around' },
    cooldown: 6,
    phases: [
      { name: 'windup', seconds: 0.55, move: 0.2 },
      {
        name: 'active',
        seconds: 0.45,
        move: 0,
        each: [{ use: 'attack.hit', with: { area: { kind: 'sweep', length: 1.3, half: 0.16, from: -Math.PI, to: Math.PI }, damage: 20, knock: 120 } }],
      },
      { name: 'recovery', seconds: 0.5, move: 0.2 },
    ],
  },
};
