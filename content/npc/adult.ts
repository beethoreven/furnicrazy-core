import type { Person } from '../types.ts';

export const adult: Person = {
  id: 'adult',
  name: '大人',
  size: { width: 0.8, depth: 0.66, height: 1.73 },
  model: {
    colours: { skin: '#ffcfa8', hair: '#5a3d2b', top: '#ffd166', trousers: '#6d8fc7', slipper: '#f28fb1' },
    joints: {
      torso: { pivot: [0, 0.8, 0] },
      head: { pivot: [0, 1.35, 0], parent: 'torso' },
      armL: { pivot: [0.24, 1.25, 0], parent: 'torso' },
      armR: { pivot: [-0.24, 1.25, 0], parent: 'torso' },
      legL: { pivot: [0.11, 0.8, 0] },
      legR: { pivot: [-0.11, 0.8, 0] },
    },
    parts: [
      { shape: { kind: 'box', size: [0.5, 0.62, 0.28], r: 0.12, top: [0.02, 0.02, 0.02, 0.02] }, at: [0, 0.76, 0], paint: 'top', joint: 'torso' },
      { shape: { kind: 'ball', size: [0.36, 0.38, 0.38] }, at: [0, 1.32, 0.03], paint: 'skin', joint: 'head' },
      { shape: { kind: 'ball', size: [0.4, 0.33, 0.38] }, at: [0, 1.4, -0.03], paint: 'hair', joint: 'head' },
      { shape: { kind: 'ball', size: [0.17, 0.17, 0.17] }, at: [0, 1.55, -0.18], paint: 'hair', joint: 'head' },
      {
        shape: {
          kind: 'tube',
          r: 0.065,
          path: [
            [0.26, 1.24, 0],
            [0.33, 1.02, 0.06],
            [0.29, 0.96, 0.28],
          ],
        },
        paint: 'top',
        joint: 'armL',
        mirrorX: 'armR',
      },
      { shape: { kind: 'ball', size: [0.13, 0.13, 0.13] }, at: [0.28, 0.9, 0.33], paint: 'skin', joint: 'armL', mirrorX: 'armR' },
      {
        shape: {
          kind: 'tube',
          r: 0.09,
          path: [
            [0.11, 0.8, 0],
            [0.12, 0.45, 0.02],
            [0.12, 0.12, 0],
          ],
        },
        paint: 'trousers',
        joint: 'legL',
        mirrorX: 'legR',
      },
      { shape: { kind: 'box', size: [0.16, 0.12, 0.32], r: 0.055 }, at: [0.12, 0, 0.06], paint: 'slipper', joint: 'legL', mirrorX: 'legR' },
    ],
    motions: {
      move: { clip: 'run' },
      chase: { clip: 'furious', mark: 'anger', sound: 'rush' },
      strike: { clip: 'strike', mark: 'anger', sound: 'attack' },
      gloat: { clip: 'gloat' },
      search: { clip: 'furious', mark: 'anger' },
      puzzled: { clip: 'look-around', mark: 'question' },
      soothe: { clip: 'soothe', mark: 'heart', sound: 'hum', every: 1.6 },
    },
  },
  speed: 3.8,
  person: {
    contact: 'ghost',
    hurries: ['chase', 'strike'],
    brain: {
      use: 'catcher',
      with: { escape: 3, sight: 9, eye: 1.55, reach: 0.75, strike: 0.45, gloat: 0.8, puzzled: 1.8, soothe: 3, calm: 0.6, repath: 0.4 },
    },
  },
  clips: {
    // Trembles with rage, on top of running.
    furious: {
      clock: 'time',
      tracks: [
        { on: 'head', ch: 'rz', wave: { amp: 7, per: 0.13 } },
        { on: 'torso', ch: 'rx', wave: { amp: 3, per: 0.2, bias: 8 } },
        { on: 'armL', ch: 'rz', wave: { amp: 6, per: 0.16, bias: 16 } },
        { on: 'armR', ch: 'rz', wave: { amp: 6, per: 0.16, bias: -16 } },
      ],
    },
    // Bends down and pats.
    soothe: {
      clock: 'time',
      tracks: [
        { on: 'root', ch: 'y', keys: [[0, 0], [0.4, -0.16, 'inOut']] },
        { on: 'torso', ch: 'rx', keys: [[0, 0], [0.4, 38, 'inOut']] },
        { on: 'torso', ch: 'rz', wave: { amp: 5, per: 1.6 } },
        { on: 'head', ch: 'rz', wave: { amp: 9, per: 1.6, phase: 0.1 } },
        { on: 'armL', ch: 'rx', keys: [[0, 0], [0.4, -48, 'inOut']] },
        { on: 'armR', ch: 'rx', keys: [[0, 0], [0.4, -52, 'inOut']] },
        { on: 'armR', ch: 'rx', wave: { amp: 16, per: 0.55 } },
      ],
    }, // prettier-ignore
    strike: {
      clock: 'time',
      tracks: [
        {
          on: 'armL',
          ch: 'rx',
          keys: [
            [0, 0],
            [0.3, -165, 'out'],
            [0.45, 20, 'in'],
          ],
        },
        {
          on: 'armR',
          ch: 'rx',
          keys: [
            [0, 0],
            [0.3, -165, 'out'],
            [0.45, 20, 'in'],
          ],
        },
        {
          on: 'torso',
          ch: 'rx',
          keys: [
            [0, 0],
            [0.3, -12, 'out'],
            [0.45, 34, 'in'],
          ],
        },
      ],
    },
    gloat: {
      clock: 'time',
      tracks: [
        {
          on: 'armL',
          ch: 'rz',
          keys: [
            [0, 0],
            [0.2, 38, 'out'],
          ],
        },
        {
          on: 'armR',
          ch: 'rz',
          keys: [
            [0, 0],
            [0.2, -38, 'out'],
          ],
        },
        { on: 'root', ch: 'y', wave: { amp: 0.05, per: 0.5, abs: true } },
      ],
    },
    'look-around': {
      clock: 'time',
      tracks: [
        { on: 'head', ch: 'ry', wave: { amp: 65, per: 1.6 } },
        { on: 'torso', ch: 'ry', wave: { amp: 22, per: 1.6 } },
      ],
    },
    run: {
      clock: 'stride',
      tracks: [
        { on: 'legL', ch: 'rx', wave: { amp: 42, per: 1.5 } },
        { on: 'legR', ch: 'rx', wave: { amp: 42, per: 1.5, phase: 0.5 } },
        { on: 'armL', ch: 'rx', wave: { amp: 45, per: 1.5, phase: 0.5 } },
        { on: 'armR', ch: 'rx', wave: { amp: 45, per: 1.5 } },
        { on: 'torso', ch: 'ry', wave: { amp: 12, per: 1.5 } },
        { on: 'torso', ch: 'rx', wave: { amp: 0, per: 1, bias: 14 } },
        { on: 'root', ch: 'y', wave: { amp: 0.08, per: 1.5, abs: true } },
      ],
    },
  },
};
