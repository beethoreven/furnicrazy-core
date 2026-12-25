import type { Furniture } from '../types.ts';

export const robot_vacuum: Furniture = {
  id: 'robot_vacuum',
  name: '掃地機器人',
  en: { name: 'Robot Vacuum' },
  ready: true,
  size: { width: 0.42, depth: 0.42, height: 0.13 },
  model: {
    colours: { shell: '#47506a', deck: '#6f7b98', bumper: '#2f3547', light: '#7ee0c0', brush: '#ffb648', rubber: '#23283a' },
    joints: { brush: { pivot: [-0.13, 0.02, 0.13] }, turret: { pivot: [0, 0.09, -0.05] } },
    parts: [
      { shape: { kind: 'cyl', r: 0.2, h: 0.085, bevel: 0.022 }, at: [0, 0.012, 0], paint: 'shell' },
      // the bumper runs around the front half
      {
        shape: {
          kind: 'tube',
          r: 0.018,
          path: Array.from({ length: 9 }, (_, i) => {
            const angle = (i / 8) * Math.PI;
            return [Math.cos(angle) * 0.192, 0.05, Math.sin(angle) * 0.192] as const;
          }),
        },
        paint: 'bumper',
      },
      { shape: { kind: 'cyl', r: 0.15, h: 0.012, bevel: 0.004 }, at: [0, 0.09, 0], paint: 'deck', outline: false },
      { shape: { kind: 'cyl', r: 0.055, h: 0.032, bevel: 0.01 }, at: [0, 0.095, -0.05], paint: 'bumper', joint: 'turret' },
      { shape: { kind: 'box', size: [0.018, 0.008, 0.05], r: 0.003 }, at: [0, 0.124, -0.03], paint: 'light', joint: 'turret', outline: false },
      { shape: { kind: 'cyl', r: 0.018, h: 0.012, bevel: 0.004 }, at: [0.09, 0.096, -0.09], paint: 'light', outline: false },
      // a little star of bristles at the front corner
      ...[0, 60, 120].map((turn) => ({
        shape: { kind: 'box' as const, size: [0.13, 0.008, 0.016] as const, r: 0.003 },
        at: [-0.13, 0.008, 0.13] as const,
        rot: [0, turn, 0] as const,
        paint: 'brush',
        joint: 'brush',
        outline: false as const,
      })),
    ],
    sockets: { tell: { at: [0, 0.115, 0.095], size: 0.062, gap: 0.15 } },
    motions: { move: { clip: 'glide' }, attack: { clip: 'ram' }, skill: { clip: 'duck' } },
  },
  clips: {
    glide: {
      clock: 'stride',
      tracks: [
        { on: 'brush', ch: 'ry', wave: { amp: 170, per: 0.9 } },
        { on: 'turret', ch: 'ry', wave: { amp: 170, per: 1.6 } },
        { on: 'root', ch: 'rz', wave: { amp: 1.5, per: 0.5 } },
      ],
    },
    // Rolls back, shoots off faster and faster, and bounces to a stop.
    ram: {
      clock: 'action',
      tracks: [
        {
          on: 'root',
          ch: 'z',
          keys: [
            [0, 0],
            [0.9, -0.16, 'out'],
            [1.3, 0, 'in'],
          ],
        },
        {
          on: 'root',
          ch: 'rx',
          keys: [
            [0, 0],
            [0.9, -9, 'out'],
            [1.3, 5, 'out'],
            [2, 9],
            [2.3, -10, 'out'],
            [3, 0, 'back'],
          ],
        },
        { on: 'root', ch: 'squash', wave: { amp: 0.06, per: 0.12 } },
        {
          on: 'turret',
          ch: 'ry',
          keys: [
            [0, 0],
            [3, 1440],
          ],
        },
        {
          on: 'brush',
          ch: 'ry',
          keys: [
            [0, 0],
            [3, 2160],
          ],
        },
      ],
    },
    // Makes itself flat.
    duck: {
      clock: 'action',
      tracks: [
        {
          on: 'root',
          ch: 'squash',
          keys: [
            [0, 0],
            [0.9, -0.3, 'out'],
            [2, -0.3],
          ],
        },
        {
          on: 'tell',
          ch: 'scale',
          keys: [
            [0, 0],
            [0.9, -0.3, 'out'],
            [2, -0.3],
          ],
        },
        {
          on: 'turret',
          ch: 'y',
          keys: [
            [0, 0],
            [0.9, -0.03, 'out'],
            [2, -0.03],
          ],
        },
        {
          on: 'brush',
          ch: 'ry',
          keys: [
            [0, 0],
            [2, 1800],
          ],
        },
      ],
    },
  },
  attack: {
    about: '直直衝過去，越衝越快',
    en: { about: 'Charges straight ahead, faster and faster' },
    cooldown: 1.5,
    phases: [
      { name: 'windup', seconds: 0.45, move: 0 },
      {
        name: 'ram',
        seconds: 0.6,
        move: 0,
        dash: 5,
        rush: 0.75,
        each: [{ use: 'attack.hit', with: { area: { kind: 'around', grow: 0.08 }, damage: 20, knock: 156 } }],
      },
      { name: 'recovery', seconds: 0.4, move: 0.3 },
    ],
  },
  skill: {
    about: '鑽到別的傢俱底下躲起來',
    en: { about: 'Slips under other furniture to hide' },
    cooldown: 5,
    phases: [
      { name: 'windup', seconds: 0.25, move: 0.6 },
      { name: 'under', seconds: 3, move: 1.15, aim: 1, under: true, exit: [{ use: 'self.settle' }] },
    ],
  },
};
