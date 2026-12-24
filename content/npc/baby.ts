import type { Person } from '../types.ts';

export const baby: Person = {
  id: 'baby',
  name: '寶寶',
  size: { width: 0.47, depth: 0.81, height: 0.57 },
  model: {
    colours: { skin: '#ffd3b0', suit: '#8ecae6', nappy: '#ffffff', hair: '#8a5a3b', mouth: '#b3413f' },
    joints: {
      head: { pivot: [0, 0.24, 0.12] },
      // inside the head until it is opened wide
      mouth: { pivot: [0, 0.3, 0.26], parent: 'head' },
      handL: { pivot: [0.12, 0.2, 0.08] },
      handR: { pivot: [-0.12, 0.2, 0.08] },
      legL: { pivot: [0.1, 0.16, -0.16] },
      legR: { pivot: [-0.1, 0.16, -0.16] },
    },
    parts: [
      { shape: { kind: 'ball', size: [0.32, 0.26, 0.42] }, at: [0, 0.08, -0.02], paint: 'suit' },
      { shape: { kind: 'ball', size: [0.36, 0.28, 0.3] }, at: [0, 0.07, -0.19], paint: 'nappy' },
      { shape: { kind: 'ball', size: [0.36, 0.33, 0.35] }, at: [0, 0.16, 0.24], paint: 'skin', joint: 'head' },
      { shape: { kind: 'ball', size: [0.08, 0.08, 0.08] }, at: [0.18, 0.28, 0.22], paint: 'skin', joint: 'head', mirrorX: true },
      { shape: { kind: 'ball', size: [0.15, 0.13, 0.1] }, at: [0, 0.27, 0.29], paint: 'mouth', joint: 'mouth', outline: false },
      {
        shape: {
          kind: 'tube',
          r: 0.02,
          path: [
            [0, 0.47, 0.18],
            [0.04, 0.53, 0.2],
            [0.02, 0.54, 0.25],
            [-0.02, 0.51, 0.24],
          ],
        },
        paint: 'hair',
        joint: 'head',
      },
      { shape: { kind: 'ball', size: [0.11, 0.09, 0.14] }, at: [0.18, 0, 0.16], paint: 'skin', joint: 'handL', mirrorX: 'handR' },
      {
        shape: {
          kind: 'tube',
          r: 0.05,
          path: [
            [0.12, 0.18, 0.08],
            [0.17, 0.12, 0.1],
            [0.18, 0.05, 0.14],
          ],
        },
        paint: 'suit',
        joint: 'handL',
        mirrorX: 'handR',
      },
      {
        shape: {
          kind: 'tube',
          r: 0.055,
          path: [
            [0.12, 0.12, -0.16],
            [0.17, 0.06, -0.2],
            [0.17, 0.05, -0.34],
          ],
        },
        paint: 'skin',
        joint: 'legL',
        mirrorX: 'legR',
      },
    ],
    motions: {
      move: { clip: 'crawl' },
      sit: { clip: 'sit', sound: 'babble' },
      cry: { clip: 'cry', mark: 'tears', sound: 'cry', every: 1.3 },
    },
  },
  speed: 0.7,
  person: { contact: 'yields', brain: { use: 'wander', with: { go: [2, 6], rest: [1, 3.5] } } },
  clips: {
    // Sits down, throws its head back, and beats about.
    cry: {
      clock: 'time',
      tracks: [
        { on: 'root', ch: 'rx', keys: [[0, 0], [0.3, -34, 'out']] },
        { on: 'root', ch: 'y', keys: [[0, 0], [0.3, 0.05, 'out']] },
        { on: 'root', ch: 'squash', wave: { amp: 0.06, per: 0.65 } },
        { on: 'head', ch: 'rx', keys: [[0, 0], [0.3, -30, 'out']] },
        { on: 'head', ch: 'rz', wave: { amp: 9, per: 0.4 } },
        { on: 'mouth', ch: 'z', keys: [[0, 0], [0.25, 0.09, 'out']] },
        { on: 'mouth', ch: 'scale', wave: { amp: 0.22, per: 0.65 } },
        { on: 'handL', ch: 'y', wave: { amp: 0.17, per: 0.5, abs: true } },
        { on: 'handR', ch: 'y', wave: { amp: 0.17, per: 0.5, abs: true, phase: 0.25 } },
      ],
    }, // prettier-ignore
    sit: {
      clock: 'time',
      tracks: [
        {
          on: 'root',
          ch: 'rx',
          keys: [
            [0, 0],
            [0.35, -38, 'inOut'],
          ],
        },
        {
          on: 'root',
          ch: 'y',
          keys: [
            [0, 0],
            [0.35, 0.05, 'inOut'],
          ],
        },
        { on: 'handL', ch: 'y', wave: { amp: 0.1, per: 0.7, abs: true } },
        { on: 'handR', ch: 'y', wave: { amp: 0.1, per: 0.9, abs: true } },
        { on: 'head', ch: 'ry', wave: { amp: 22, per: 2.6 } },
      ],
    },
    crawl: {
      clock: 'stride',
      tracks: [
        { on: 'handL', ch: 'z', wave: { amp: 0.09, per: 0.4 } },
        { on: 'handR', ch: 'z', wave: { amp: 0.09, per: 0.4, phase: 0.5 } },
        { on: 'legR', ch: 'z', wave: { amp: 0.07, per: 0.4 } },
        { on: 'legL', ch: 'z', wave: { amp: 0.07, per: 0.4, phase: 0.5 } },
        { on: 'root', ch: 'ry', wave: { amp: 7, per: 0.4 } },
        { on: 'head', ch: 'rz', wave: { amp: 9, per: 0.4, phase: 0.25 } },
      ],
    },
  },
};
