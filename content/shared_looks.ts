// Used by every character. A character's own `clips` and `motions` win over these.
import type { Clip, Model, MotionRef } from './types.ts';

/** The tell. One model for everybody; each character only says where it goes and how big it is. */
export const eyes: Model = {
  colours: { white: '#ffffff', pupil: '#22252e' },
  parts: [
    { shape: { kind: 'ball', size: [2, 2, 2] }, at: [0, -0.35, 0], paint: 'white' },
    { shape: { kind: 'ball', size: [1.05, 0.5, 1.05] }, at: [0, 1.24, 0.34], rot: [22, 0, 0], paint: 'pupil', outline: false },
    { shape: { kind: 'ball', size: [0.34, 0.16, 0.34] }, at: [0.22, 1.66, 0.2], paint: 'white', outline: false },
  ],
};

export const sharedClips: Record<string, Clip> = {
  'tell-pop': {
    clock: 'time',
    tracks: [
      {
        on: 'tell',
        ch: 'scale',
        keys: [
          [0, -1],
          [0.28, 0, 'back'],
        ],
      },
      {
        on: 'root',
        ch: 'squash',
        keys: [
          [0, 0],
          [0.07, -0.18, 'out'],
          [0.18, 0.14, 'inOut'],
          [0.34, 0, 'inOut'],
        ],
      },
    ],
  },
  drowsy: {
    clock: 'action',
    tracks: [
      {
        on: 'tell',
        ch: 'scale',
        keys: [
          [0, 0],
          [1, 0],
          [2, -0.45, 'inOut'],
        ],
      },
    ],
  },
  jolt: {
    clock: 'time',
    tracks: [
      {
        on: 'root',
        ch: 'rz',
        keys: [
          [0, 0],
          [0.05, 7, 'out'],
          [0.13, -5, 'inOut'],
          [0.22, 0, 'inOut'],
        ],
      },
      {
        on: 'root',
        ch: 'squash',
        keys: [
          [0, 0],
          [0.05, -0.12, 'out'],
          [0.22, 0, 'inOut'],
        ],
      },
    ],
  },
  thud: {
    clock: 'time',
    tracks: [
      {
        on: 'root',
        ch: 'squash',
        keys: [
          [0, -0.3],
          [0.12, 0.12, 'inOut'],
          [0.26, 0, 'inOut'],
        ],
      },
    ],
  },
  breathe: { clock: 'time', tracks: [{ on: 'root', ch: 'squash', wave: { amp: 0.02, per: 1.6 } }] },
  hop: {
    clock: 'stride',
    tracks: [
      { on: 'root', ch: 'y', wave: { amp: 0.12, per: 1.4, abs: true } },
      { on: 'root', ch: 'squash', wave: { amp: 0.1, per: 0.7, phase: 0.75 } },
      { on: 'wheels', ch: 'rx', wave: { amp: 25, per: 0.8 } },
    ],
  },
  waddle: {
    clock: 'stride',
    tracks: [
      { on: 'root', ch: 'rz', wave: { amp: 6, per: 1.2 } },
      { on: 'root', ch: 'y', wave: { amp: 0.07, per: 1.2, abs: true } },
      { on: 'root', ch: 'squash', wave: { amp: 0.05, per: 0.6 } },
    ],
  },
  dizzy: {
    clock: 'action',
    tracks: [
      { on: 'root', ch: 'rz', wave: { amp: 7, per: 0.25 } },
      { on: 'root', ch: 'ry', wave: { amp: 9, per: 0.5 } },
      { on: 'tell', ch: 'scale', wave: { amp: 0.18, per: 0.125 } },
    ],
  },
  // Written for a hop of 1 m; the real height comes from the character's `jump.height`.
  jump: {
    clock: 'action',
    tracks: [
      {
        on: 'root',
        ch: 'y',
        keys: [
          [0, 0],
          [0.15, 0],
          [0.5, 1, 'out'],
          [0.85, 0, 'in'],
        ],
      },
      {
        on: 'root',
        ch: 'squash',
        keys: [
          [0, 0],
          [0.15, -1.1, 'out'],
          [0.4, 0.9, 'inOut'],
          [0.85, 0],
          [0.92, -1, 'out'],
          [1, 0, 'inOut'],
        ],
      },
    ],
  },
};
export const sharedMotions: Record<string, MotionRef> = {
  reveal: { clip: 'tell-pop' },
  idle: { clip: 'breathe' },
  rehide: { clip: 'drowsy' },
  hit: { clip: 'jolt' },
  land: { clip: 'thud' },
  stunned: { clip: 'dizzy' },
};

/** What is left of a player's furniture. White, so that it can take the colour of what broke. */
export const shards: Model = {
  colours: { piece: '#ffffff' },
  parts: (
    [
      [-0.3, 0.2, 25, 0.2],
      [0.24, 0.28, 70, 0.16],
      [0.02, -0.04, 10, 0.24],
      [-0.16, -0.32, 50, 0.15],
      [0.34, -0.14, 35, 0.18],
      [0.1, 0.42, 80, 0.11],
      [-0.42, -0.08, 15, 0.12],
    ] as const
  ).map(([x, z, turn, size]) => ({
    shape: { kind: 'box' as const, size: [size, 0.05, size * 0.7] as const, r: 0.015 },
    at: [x, 0, z] as const,
    rot: [0, turn, 6] as const,
    paint: 'piece',
  })),
};

/** Little stars that circle above anyone who is dizzy. */
export const stars: Model = {
  colours: { a: '#ffd166', b: '#fff3dc' },
  parts: [0, 1, 2, 3].map((i) => {
    const a = (i * Math.PI) / 2;
    return {
      shape: { kind: 'box' as const, size: [0.09, 0.03, 0.09] as const, r: 0.012 },
      at: [Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3] as const,
      rot: [0, 45 + i * 20, 0] as const,
      paint: i % 2 ? 'a' : 'b',
    };
  }),
};
