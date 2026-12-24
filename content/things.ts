// Things that furniture throws. They lie flat, for they are seen from straight above.
import type { Model, Part } from './types.ts';

const cloth = (size: readonly [number, number, number], at: readonly [number, number, number], paint: string, turn = 0): Part => ({
  shape: { kind: 'box', size, r: 0.014 },
  at,
  rot: [0, turn, 0],
  paint,
});

export const things: Record<string, Model> = {
  shirt: {
    colours: { cloth: '#ff8fa3', stripe: '#fff3dc', collar: '#e0605e' },
    parts: [
      cloth([0.26, 0.035, 0.34], [0, 0, 0], 'cloth'),
      cloth([0.17, 0.034, 0.12], [0.18, 0, -0.1], 'cloth', -28),
      cloth([0.17, 0.034, 0.12], [-0.18, 0, -0.1], 'cloth', 28),
      { ...cloth([0.262, 0.01, 0.045], [0, 0.031, 0.02], 'stripe'), outline: false },
      { ...cloth([0.262, 0.01, 0.045], [0, 0.031, 0.11], 'stripe'), outline: false },
      { ...cloth([0.11, 0.012, 0.04], [0, 0.03, -0.15], 'collar'), outline: false },
    ],
  },
  trousers: {
    colours: { cloth: '#5b84c4', belt: '#7a5542', button: '#ffd166' },
    parts: [
      cloth([0.27, 0.04, 0.12], [0, 0, -0.15], 'cloth'),
      cloth([0.12, 0.038, 0.34], [0.085, 0, 0.05], 'cloth', 5),
      cloth([0.12, 0.038, 0.34], [-0.085, 0, 0.05], 'cloth', -5),
      { ...cloth([0.275, 0.012, 0.035], [0, 0.035, -0.19], 'belt'), outline: false },
      { ...cloth([0.03, 0.014, 0.03], [0, 0.036, -0.19], 'button'), outline: false },
    ],
  },
  underpants: {
    colours: { cloth: '#ffffff', dot: '#e0605e', band: '#8fd3e8' },
    parts: [
      cloth([0.3, 0.035, 0.1], [0, 0, -0.07], 'cloth'),
      cloth([0.13, 0.034, 0.14], [0.04, 0, 0.02], 'cloth', 38),
      cloth([0.13, 0.034, 0.14], [-0.04, 0, 0.02], 'cloth', -38),
      { ...cloth([0.305, 0.012, 0.03], [0, 0.03, -0.105], 'band'), outline: false },
      ...[[-0.08, -0.05], [0.08, -0.05], [0, 0], [0, 0.06]].map(([x, z]): Part => ({ shape: { kind: 'cyl', r: 0.016, h: 0.008 }, at: [x!, 0.031, z!], paint: 'dot', outline: false })), // prettier-ignore
    ],
  },
};
