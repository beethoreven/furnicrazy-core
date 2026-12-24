// Signs that hover above somebody. They lie flat and the same way up as the picture, for they are seen from straight above.
import type { Clip, Model, Part } from './types.ts';

const line = (path: readonly (readonly [x: number, z: number])[], r: number, paint: string): Part => ({ shape: { kind: 'tube', r, path: path.map(([x, z]) => [x, 0, z] as const) }, paint }); // prettier-ignore
const dot = (x: number, z: number, size: number, paint: string, joint?: string): Part => ({ shape: { kind: 'ball', size: [size, size * 0.7, size] }, at: [x, -size * 0.35, z], paint, ...(joint && { joint }) }); // prettier-ignore

export interface Mark {
  model: Model;
  /** Runs on seconds. */
  clip: Clip;
  /** Where on the picture: above the head, at its upper right, or all around it. */
  at: 'above' | 'corner' | 'around';
}
const beat = (amp: number, per: number): Clip => ({ clock: 'time', tracks: [{ on: 'root', ch: 'scale', wave: { amp, per } }] });

export const marks: Record<string, Mark> = {
  /** Swollen veins, throbbing. */
  anger: {
    model: {
      colours: { vein: '#e3202a' },
      parts: [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ].map(([a, b]) => line([[0.06, 0.27], [0.075, 0.14], [0.14, 0.075], [0.27, 0.06]].map(([x, z]) => [x! * a!, z! * b!] as const), 0.036, 'vein')), // prettier-ignore
    },
    clip: beat(0.16, 0.34),
    at: 'corner',
  },
  /** Has noticed somebody. */
  alert: {
    model: { colours: { sign: '#ff5a4d' }, parts: [line([[0, -0.24], [0, -0.02]], 0.05, 'sign'), dot(0, 0.12, 0.12, 'sign')] }, // prettier-ignore
    clip: beat(0.12, 0.4),
    at: 'above',
  },
  /** Has lost somebody. */
  question: {
    model: {
      colours: { sign: '#fff3dc' },
      parts: [line([[-0.11, -0.13], [-0.07, -0.22], [0.02, -0.25], [0.1, -0.19], [0.09, -0.1], [0.01, -0.04], [0, 0.03]], 0.034, 'sign'), dot(0, 0.14, 0.09, 'sign')], // prettier-ignore
    },
    clip: { clock: 'time', tracks: [{ on: 'root', ch: 'ry', wave: { amp: 14, per: 1.2 } }] },
    at: 'above',
  },
  heart: {
    model: {
      colours: { heart: '#ff7f9b' },
      parts: [
        dot(-0.065, -0.05, 0.16, 'heart'),
        dot(0.065, -0.05, 0.16, 'heart'),
        { shape: { kind: 'box', size: [0.15, 0.07, 0.15], r: 0.03 }, at: [0, -0.035, 0.005], rot: [0, 45, 0], paint: 'heart' },
      ],
    },
    clip: beat(0.14, 0.8),
    at: 'above',
  },
  /** Drops that jump out to both sides. */
  tears: {
    model: {
      colours: { drop: '#6ec6ea' },
      joints: { left: { pivot: [0, 0, 0] }, right: { pivot: [0, 0, 0] } },
      parts: [
        dot(0.12, -0.02, 0.11, 'drop', 'left'),
        dot(0.2, 0.09, 0.08, 'drop', 'left'),
        dot(-0.12, -0.02, 0.11, 'drop', 'right'),
        dot(-0.2, 0.09, 0.08, 'drop', 'right'),
      ],
    },
    clip: {
      clock: 'time',
      tracks: [
        { on: 'left', ch: 'x', wave: { amp: 0.16, per: 0.9, abs: true } },
        { on: 'right', ch: 'x', wave: { amp: -0.16, per: 0.9, abs: true, phase: 0.25 } },
        { on: 'left', ch: 'scale', wave: { amp: 0.3, per: 0.9 } },
        { on: 'right', ch: 'scale', wave: { amp: 0.3, per: 0.9, phase: 0.25 } },
      ],
    },
    at: 'around',
  },
  /** Little stars that circle above anyone who is dizzy. */
  stars: {
    model: {
      colours: { a: '#ffd166', b: '#fff3dc' },
      parts: [0, 1, 2, 3].map((i): Part => {
        const a = (i * Math.PI) / 2;
        return {
          shape: { kind: 'box', size: [0.09, 0.03, 0.09], r: 0.012 },
          at: [Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3],
          rot: [0, 45 + i * 20, 0],
          paint: i % 2 ? 'a' : 'b',
        };
      }),
    },
    clip: { clock: 'time', tracks: [{ on: 'root', ch: 'ry', keys: [[0, 0], [600, 600 * 500]] }] }, // prettier-ignore
    at: 'around',
  },
};
