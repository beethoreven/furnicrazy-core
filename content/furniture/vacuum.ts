import type { Furniture } from '../types.ts';

export const vacuum: Furniture = {
  id: 'vacuum',
  name: '吸塵器',
  ready: true,
  size: { width: 0.56, depth: 0.9, height: 0.46 },
  model: {
    colours: { shell: '#35b3a4', deck: '#e9f6ef', rubber: '#3b4252', hose: '#8d99ae', brush: '#ffb648', button: '#ff7a59' },
    joints: {
      wheels: { pivot: [0, 0.13, -0.2] },
      head: { pivot: [0, 0.05, 0.22] },
    },
    parts: [
      { shape: { kind: 'box', size: [0.44, 0.3, 0.58], r: 0.13, top: [0.03, 0.03, 0.03, 0.05] }, at: [0, 0.05, -0.15], paint: 'shell' },
      { shape: { kind: 'cyl', r: 0.17, h: 0.05, bevel: 0.02 }, at: [0, 0.34, -0.2], paint: 'deck' },
      { shape: { kind: 'cyl', r: 0.045, h: 0.03, bevel: 0.012 }, at: [0, 0.385, -0.2], paint: 'button', outline: false },
      { shape: { kind: 'cyl', r: 0.13, h: 0.09, bevel: 0.03 }, at: [0.235, 0.13, -0.24], rot: [0, 0, 90], paint: 'rubber', joint: 'wheels', mirrorX: true },
      // hose: leaves the back, runs along the right side and plugs in low at the front right (keeps the face area clear)
      {
        shape: {
          kind: 'tube',
          r: 0.036,
          path: [
            [-0.15, 0.3, -0.36],
            [-0.02, 0.4, -0.4],
            [0.14, 0.4, -0.35],
            [0.215, 0.38, -0.14],
            [0.21, 0.28, 0.06],
            [0.17, 0.13, 0.14],
          ],
        },
        paint: 'hose',
      },
      // rigid pipe on the moving joint: at rest most of it is inside the shell, so a lunge shows a longer pipe and never a gap
      {
        shape: {
          kind: 'tube',
          r: 0.03,
          path: [
            [0.15, 0.1, -0.1],
            [0.15, 0.1, 0.1],
            [0.15, 0.07, 0.35],
          ],
        },
        paint: 'rubber',
        joint: 'head',
      },
      { shape: { kind: 'box', size: [0.52, 0.09, 0.17], r: 0.04 }, at: [0, 0.0, 0.355], paint: 'brush', joint: 'head' },
      { shape: { kind: 'box', size: [0.4, 0.02, 0.04], r: 0.01 }, at: [0, 0.085, 0.385], paint: 'rubber', joint: 'head', outline: false },
    ],
    sockets: { tell: { at: [-0.03, 0.3, 0.05], size: 0.1, gap: 0.21 } },
    motions: { move: { clip: 'hop', amp: 0.5 }, attack: { clip: 'suck-lunge' }, skill: { clip: 'blow' } },
  },
  clips: {
    blow: {
      clock: 'action',
      tracks: [
        {
          on: 'root',
          ch: 'squash',
          keys: [
            [0, 0],
            [1, 0.28, 'inOut'],
            [1.3, -0.15, 'out'],
            [3, 0, 'back'],
          ],
        },
        {
          on: 'root',
          ch: 'z',
          keys: [
            [0, 0],
            [1, 0.05],
            [1.3, -0.22, 'out'],
            [3, 0, 'inOut'],
          ],
        },
        {
          on: 'head',
          ch: 'z',
          keys: [
            [0, 0],
            [1, -0.05],
            [1.2, 0.22, 'out'],
            [2, 0.18],
            [3, 0, 'inOut'],
          ],
        },
      ],
    },
    'suck-lunge': {
      clock: 'action',
      tracks: [
        {
          on: 'root',
          ch: 'z',
          keys: [
            [0, 0],
            [1, -0.18, 'out'],
            [1.4, 0.35, 'out'],
            [2, 0.35],
            [3, 0, 'inOut'],
          ],
        },
        {
          on: 'root',
          ch: 'squash',
          keys: [
            [0, 0],
            [1, -0.2, 'out'],
            [1.4, 0.15, 'out'],
            [3, 0, 'inOut'],
          ],
        },
        {
          on: 'head',
          ch: 'z',
          keys: [
            [0, 0],
            [1, 0],
            [1.4, 0.3, 'out'],
            [2, 0.3],
            [3, 0, 'inOut'],
          ],
        },
      ],
    },
  },
  jump: { height: 0.14, seconds: 0.4 },
  attack: {
    // draws in whatever is in front, then grinds at it
    cooldown: 1.5,
    phases: [
      { name: 'windup', seconds: 0.5, move: 0.5 },
      {
        name: 'active',
        seconds: 1,
        move: 0.4,
        anchored: true,
        each: [
          { use: 'attack.hit', name: 'suck', with: { area: { kind: 'cone', range: 2.5, cosine: 0.82 }, pull: 300 } },
          { use: 'attack.hit', name: 'grind', with: { area: { kind: 'cone', range: 0.9, cosine: 0.5 }, damage: 7, again: 0.4 } },
        ],
      },
      { name: 'recovery', seconds: 0.4, move: 0.5 },
    ],
  },
  skill: {
    // the other way round: blows everything in front away, hardly hurts
    cooldown: 6,
    phases: [
      { name: 'windup', seconds: 0.5, move: 0.3 },
      {
        name: 'active',
        seconds: 0.25,
        move: 0,
        anchored: true,
        each: [{ use: 'attack.hit', with: { area: { kind: 'cone', range: 2.2, cosine: 0.75 }, damage: 4, knock: 300 } }],
      },
      { name: 'recovery', seconds: 0.45, move: 0.5 },
    ],
  },
};
