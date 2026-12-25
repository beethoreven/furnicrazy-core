import type { Furniture } from '../types.ts';

export const washer: Furniture = {
  id: 'washer',
  name: '洗衣機',
  en: { name: 'Washing Machine' },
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
    joints: { door: { pivot: [-0.2, 0.42, 0.3] } },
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
    sockets: { tell: { at: [0, 0.83, 0.17], size: 0.11, gap: 0.3 } },
    motions: { move: { clip: 'waddle', amp: 0.8 }, attack: { clip: 'flap' }, skill: { clip: 'laundry' } },
  },
  clips: {
    // The door flies open and shut.
    flap: {
      clock: 'action',
      tracks: [
        {
          on: 'door',
          ch: 'ry',
          keys: [
            [0.95, 0],
            [1.6, -125, 'out'],
            [2, -125],
            [2.7, 0, 'in'],
          ],
        },
        {
          on: 'root',
          ch: 'ry',
          keys: [
            [0, 0],
            [0.9, -14, 'out'],
            [1.5, 12, 'out'],
            [3, 0, 'inOut'],
          ],
        },
        {
          on: 'root',
          ch: 'squash',
          keys: [
            [0, 0],
            [0.9, -0.12, 'out'],
            [1.4, 0.1, 'out'],
            [2.7, 0],
            [2.8, -0.08, 'out'],
            [3, 0],
          ],
        },
      ],
    },
    // Opens up and heaves the laundry out; what flies is no longer part of it.
    laundry: {
      clock: 'action',
      tracks: [
        {
          on: 'door',
          ch: 'ry',
          keys: [
            [0, 0],
            [0.7, -122, 'out'],
            [2.2, -122],
            [2.8, 0, 'in'],
          ],
        },
        {
          on: 'root',
          ch: 'rx',
          keys: [
            [0, 0],
            [1, -12, 'out'],
            [1.12, 9, 'out'],
            [1.3, -4, 'inOut'],
            [1.45, 9, 'out'],
            [1.63, -4, 'inOut'],
            [1.78, 9, 'out'],
            [2.2, 0, 'inOut'],
          ],
        },
        {
          on: 'root',
          ch: 'squash',
          keys: [
            [0, 0],
            [1, -0.16, 'inOut'],
            [1.12, 0.12, 'out'],
            [1.3, -0.08, 'inOut'],
            [1.45, 0.12, 'out'],
            [1.63, -0.08, 'inOut'],
            [1.78, 0.12, 'out'],
            [2.4, 0, 'back'],
          ],
        },
      ],
    },
  },
  attack: {
    about: '門甩開又關上，撞飛前面的',
    en: { about: 'Swings its door open and shut, and knocks away whoever is in front' },
    cooldown: 1,
    phases: [
      { name: 'windup', seconds: 0.4, move: 0.4 },
      {
        name: 'flap',
        seconds: 0.2,
        move: 0.2,
        each: [{ use: 'attack.hit', with: { area: { kind: 'cone', range: 0.98, cosine: 0.4226 }, damage: 20, knock: 144 } }],
      },
      { name: 'recovery', seconds: 0.35, move: 0.4 },
    ],
  },
  skill: {
    about: '丟出衣服、褲子、內褲，飛到誰就打到誰',
    en: { about: 'Throws shirts, pants and underwear that hurt whoever they hit' },
    cooldown: 6,
    phases: [
      { name: 'windup', seconds: 0.5, move: 0.2 },
      {
        name: 'throwing',
        seconds: 0.75,
        move: 0.3,
        aim: 0.5,
        each: [
          {
            use: 'attack.throw',
            with: { looks: ['shirt', 'trousers', 'underpants'], count: 3, far: 4, speed: 8, spread: 0.6109, size: 0.2, stays: 3, damage: 20, knock: 120 },
          },
        ],
      },
      { name: 'recovery', seconds: 0.45, move: 0.3 },
    ],
  },
};
