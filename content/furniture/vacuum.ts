import type { Furniture, Part, Track } from '../types.ts';

/** Fluff that is drawn in, over and over again for as long as the phase lasts, from as far as the suction goes. */
const TIMES = 6;
const fluff = (joint: string, side: number, late: number): Track[] => {
  const again = (far: number, near: number) =>
    Array.from({ length: TIMES }, (_, i) => {
      const start = 1 + (i + late) / TIMES;
      return [[start, far], [Math.min(2, start + 0.96 / TIMES), near, 'in']] as const; // prettier-ignore
    }).flat();
  return [
    { on: joint, ch: 'z', keys: [[1, 0], [1.001, 0.6], [2, 0.6], [2.001, 0]] },
    { on: joint, ch: 'z', of: 'reach', keys: [[1, 0], ...again(0.95, 0), [2.001, 0]] },
    { on: joint, ch: 'x', of: 'reach', keys: [[1, 0], ...again(side, 0), [2.001, 0]] },
  ]; // prettier-ignore
};
const ball = (joint: string, x: number, size: number): Part => ({
  shape: { kind: 'ball', size: [size, size * 0.8, size] },
  at: [x, 0.1, -0.12],
  paint: 'fluff',
  joint,
  outline: false,
});

export const vacuum: Furniture = {
  id: 'vacuum',
  name: '吸塵器',
  en: { name: 'Vacuum Cleaner' },
  ready: true,
  size: { width: 0.56, depth: 0.9, height: 0.46 },
  model: {
    colours: { shell: '#35b3a4', deck: '#e9f6ef', rubber: '#3b4252', hose: '#8d99ae', brush: '#ffb648', button: '#ff7a59', fluff: '#d9cfb8' },
    joints: {
      wheels: { pivot: [0, 0.13, -0.2] },
      head: { pivot: [0, 0.05, 0.22] },
      // pushes the head out as far as it has to go
      tube: { pivot: [0.15, 0.1, 0.1] },
      fluffA: { pivot: [0, 0.12, -0.1] },
      fluffB: { pivot: [0, 0.12, -0.1] },
      fluffC: { pivot: [0, 0.12, -0.1] },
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
      // inside the pipe until it is stretched
      {
        shape: {
          kind: 'tube',
          r: 0.027,
          path: [
            [0.15, 0.1, 0.1],
            [0.15, 0.1, 0.2],
          ],
        },
        paint: 'rubber',
        joint: 'tube',
      },
      ball('fluffA', 0, 0.17),
      ball('fluffA', 0.14, 0.1),
      ball('fluffB', 0.02, 0.14),
      ball('fluffB', -0.12, 0.1),
      ball('fluffC', 0, 0.16),
      ball('fluffC', 0.12, 0.09),
      { shape: { kind: 'box', size: [0.52, 0.09, 0.17], r: 0.04 }, at: [0, 0.0, 0.355], paint: 'brush', joint: 'head' },
      { shape: { kind: 'box', size: [0.4, 0.02, 0.04], r: 0.01 }, at: [0, 0.085, 0.385], paint: 'rubber', joint: 'head', outline: false },
    ],
    sockets: { tell: { at: [-0.03, 0.3, 0.05], size: 0.1, gap: 0.21 } },
    motions: { move: { clip: 'hop', amp: 0.5 }, attack: { clip: 'poke' }, skill: { clip: 'vacuuming' } },
  },
  clips: {
    // The brush shoots out on its pipe and comes back.
    poke: {
      clock: 'action',
      tracks: [
        {
          on: 'head',
          ch: 'z',
          of: 'reach',
          keys: [
            [1, 0],
            [1.7, 1, 'out'],
            [2, 1],
            [2.8, 0, 'inOut'],
          ],
        },
        {
          on: 'tube',
          ch: 'long',
          of: 'reach',
          keys: [
            [1, 0],
            [1.7, 10, 'out'],
            [2, 10],
            [2.8, 0, 'inOut'],
          ],
        },
        {
          on: 'root',
          ch: 'z',
          keys: [
            [0, 0],
            [1, -0.12, 'out'],
            [1.5, 0.05, 'out'],
            [3, 0, 'inOut'],
          ],
        },
        {
          on: 'root',
          ch: 'squash',
          keys: [
            [0, 0],
            [0.9, -0.16, 'out'],
            [1.4, 0.1, 'out'],
            [3, 0, 'back'],
          ],
        },
      ],
    },
    // Trembles, sweeps its brush from side to side, and draws in fluff.
    vacuuming: {
      clock: 'action',
      tracks: [
        { on: 'root', ch: 'squash', wave: { amp: 0.035, per: 0.045 } },
        {
          on: 'root',
          ch: 'rx',
          keys: [
            [0, 0],
            [1, 5, 'out'],
            [2, 5],
            [3, 0, 'inOut'],
          ],
        },
        { on: 'head', ch: 'ry', wave: { amp: 13, per: 0.2 } },
        ...fluff('fluffA', 0.1, 0),
        ...fluff('fluffB', -0.35, 0.33),
        ...fluff('fluffC', 0.32, 0.66),
      ],
    },
  },
  attack: {
    about: '伸出吸頭戳一下',
    en: { about: 'Jabs with its nozzle' },
    cooldown: 1,
    phases: [
      { name: 'windup', seconds: 0.4, move: 0.4 },
      {
        name: 'poke',
        seconds: 0.15,
        move: 0,
        each: [{ use: 'attack.hit', with: { area: { kind: 'thrust', reach: 0.95, half: 0.24 }, damage: 20, knock: 120 } }],
      },
      { name: 'recovery', seconds: 0.35, move: 0.4 },
    ],
  },
  skill: {
    about: '兩秒內可以邊走邊吸，吸到嘴邊就磨',
    en: { about: 'Vacuums on the move for two seconds, and grinds up whoever reaches the nozzle' },
    cooldown: 6,
    phases: [
      { name: 'windup', seconds: 0.4, move: 0.6 },
      {
        name: 'vacuuming',
        seconds: 2,
        move: 0.8,
        aim: 0.6,
        each: [
          { use: 'attack.hit', name: 'suck', with: { area: { kind: 'cone', range: 2.6, cosine: 0.8192 }, pull: 300 } },
          { use: 'attack.hit', name: 'grind', with: { area: { kind: 'cone', range: 0.95, cosine: 0.5 }, damage: 7, again: 0.4 } },
        ],
      },
      { name: 'recovery', seconds: 0.4, move: 0.5 },
    ],
  },
};
