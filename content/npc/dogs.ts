import type { Clip, Part, Person, V3 } from '../types.ts';

/** What makes one breed look different from another. They all behave the same. Metres. */
interface Breed {
  id: string;
  name: string;
  colours: { coat: string; light: string; dark: string; collar: string };
  /** Width, height and length of the body. */
  body: V3;
  legs: number;
  /** Across the head, and how far the snout sticks out. */
  head: number;
  snout: number;
  ears: 'pointed' | 'floppy' | 'bat';
  tail: 'curled' | 'thin' | 'stub' | 'bushy' | 'pompom';
  /** Curls all over. */
  curly?: true;
  /** How far the middle of the whole dog lies before that of its body. */
  ahead: number;
}

function earsOf({ ears, head }: Breed, top: number, z: number): Part[] {
  const side = head * 0.36;
  switch (ears) {
    case 'pointed':
      return [
        {
          shape: { kind: 'cyl', r: head * 0.2, rTop: 0.006, h: head * 0.46 },
          at: [side, top - head * 0.12, z - head * 0.1],
          rot: [-8, 0, -14],
          paint: 'coat',
          joint: 'head',
          mirrorX: true,
        },
      ];
    case 'bat':
      return [
        {
          shape: { kind: 'ball', size: [head * 0.3, head * 0.5, head * 0.16] },
          at: [side * 1.05, top - head * 0.14, z - head * 0.08],
          rot: [-10, 0, -16],
          paint: 'coat',
          joint: 'head',
          mirrorX: true,
        },
      ];
    case 'floppy':
      return [
        {
          shape: { kind: 'ball', size: [head * 0.26, head * 0.12, head * 0.62] },
          at: [head * 0.52, top - head * 0.42, z - head * 0.02],
          rot: [24, 14, -34],
          paint: 'dark',
          joint: 'head',
          mirrorX: true,
        },
      ];
  }
}
function tailOf({ tail }: Breed, y: number, z: number): Part[] {
  const along = (path: V3[], r: number, paint = 'coat'): Part => ({ shape: { kind: 'tube', r, path }, paint, joint: 'tail' });
  switch (tail) {
    case 'curled':
      return [along([[0, y, z], [0, y + 0.1, z - 0.05], [0.02, y + 0.17, z], [0.03, y + 0.14, z + 0.06]], 0.035), along([[0.02, y + 0.172, z], [0.03, y + 0.142, z + 0.06]], 0.037, 'light')]; // prettier-ignore
    case 'thin':
      return [along([[0, y, z], [0, y + 0.05, z - 0.09], [0, y + 0.09, z - 0.19]], 0.019)]; // prettier-ignore
    case 'stub':
      return [{ shape: { kind: 'ball', size: [0.07, 0.07, 0.08] }, at: [0, y - 0.03, z - 0.02], paint: 'coat', joint: 'tail' }];
    case 'bushy':
      return [along([[0, y, z], [0, y + 0.09, z - 0.09], [0, y + 0.17, z - 0.1]], 0.045), { shape: { kind: 'ball', size: [0.1, 0.12, 0.1] }, at: [0, y + 0.12, z - 0.1], paint: 'light', joint: 'tail' }]; // prettier-ignore
    case 'pompom':
      return [along([[0, y, z], [0, y + 0.08, z - 0.07]], 0.02), { shape: { kind: 'ball', size: [0.13, 0.13, 0.13] }, at: [0, y + 0.06, z - 0.09], paint: 'light', joint: 'tail' }]; // prettier-ignore
  }
}

/** All breeds are put together from the same pieces. */
function partsOf(breed: Breed): Part[] {
  const { legs, head, snout, curly } = breed;
  const [width, height, long] = breed.body;
  const back = legs + height;
  const face = long / 2 + head * 0.22;
  const low = back - head * 0.42;
  const paw = (x: number, z: number, joint: string): Part[] => [
    { shape: { kind: 'cyl', r: 0.036, h: legs + 0.05 }, at: [x, 0.01, z], paint: 'coat', joint },
    { shape: { kind: 'ball', size: curly ? [0.12, 0.11, 0.12] : [0.09, 0.06, 0.11] }, at: [x, 0, z + 0.012], paint: 'light', joint },
  ];
  const [side, front] = [width / 2 - 0.045, long / 2 - 0.075];
  return [
    { shape: { kind: 'ball', size: [width, height, long] }, at: [0, legs, 0], paint: 'coat' },
    { shape: { kind: 'ball', size: [width * 0.72, height * 0.8, long * 0.5] }, at: [0, legs - 0.012, long * 0.2], paint: 'light' },
    { shape: { kind: 'ball', size: [head * 0.9, 0.05, head * 0.8] }, at: [0, back - 0.06, long / 2 - 0.05], paint: 'collar' },
    { shape: { kind: 'ball', size: [head, head * 0.88, head] }, at: [0, low, face], paint: 'coat', joint: 'head' },
    // a neck, so that nothing gapes when it snaps at somebody
    {
      shape: { kind: 'ball', size: [head * 0.6, head * 0.5, head * 1.05] },
      at: [0, low + head * 0.02, face - head * 0.45],
      paint: 'coat',
      joint: 'head',
      outline: false,
    },
    { shape: { kind: 'ball', size: [head * 0.62, head * 0.42, snout * 2] }, at: [0, low + head * 0.06, face + head * 0.36], paint: 'light', joint: 'head' },
    {
      shape: { kind: 'ball', size: [head * 0.24, head * 0.18, head * 0.16] },
      at: [0, low + head * 0.26, face + head * 0.33 + snout],
      paint: 'dark',
      joint: 'head',
      outline: false,
    },
    {
      shape: { kind: 'ball', size: [head * 0.15, head * 0.17, head * 0.15] },
      at: [head * 0.21, low + head * 0.62, face + head * 0.27],
      paint: 'dark',
      joint: 'head',
      mirrorX: true,
      outline: false,
    },
    ...(curly
      ? [
          {
            shape: { kind: 'ball', size: [head * 0.84, head * 0.6, head * 0.78] },
            at: [0, low + head * 0.56, face - head * 0.12],
            paint: 'light',
            joint: 'head',
          } as const,
        ]
      : []),
    ...earsOf(breed, low + head * 0.88, face),
    ...tailOf(breed, back - 0.05, -long / 2 + 0.03),
    ...paw(side, front, 'legFL'),
    ...paw(-side, front, 'legFR'),
    ...paw(side, -front, 'legBL'),
    ...paw(-side, -front, 'legBR'),
  ];
}

const clips: Record<string, Clip> = {
  trot: {
    clock: 'stride',
    tracks: [
      { on: 'legFL', ch: 'rx', wave: { amp: 34, per: 0.6 } },
      { on: 'legBR', ch: 'rx', wave: { amp: 34, per: 0.6 } },
      { on: 'legFR', ch: 'rx', wave: { amp: 34, per: 0.6, phase: 0.5 } },
      { on: 'legBL', ch: 'rx', wave: { amp: 34, per: 0.6, phase: 0.5 } },
      { on: 'root', ch: 'y', wave: { amp: 0.035, per: 0.6, abs: true } },
      { on: 'tail', ch: 'ry', wave: { amp: 24, per: 0.5 } },
      { on: 'head', ch: 'rx', wave: { amp: 5, per: 0.6 } },
    ],
  },
  // Sits, wags slowly, and turns its head now and then.
  sit: {
    clock: 'time',
    tracks: [
      { on: 'root', ch: 'rx', keys: [[0, 0], [0.4, -16, 'inOut']] },
      { on: 'head', ch: 'rx', keys: [[0, 0], [0.4, 14, 'inOut']] },
      { on: 'head', ch: 'ry', wave: { amp: 26, per: 3.4 } },
      { on: 'tail', ch: 'ry', wave: { amp: 22, per: 0.8 } },
    ],
  },
  notice: {
    clock: 'time',
    tracks: [
      { on: 'root', ch: 'y', keys: [[0, 0], [0.12, 0.13, 'out'], [0.24, 0, 'in']] },
      { on: 'head', ch: 'rx', keys: [[0, 0], [0.12, -16, 'out']] },
      { on: 'tail', ch: 'rx', keys: [[0, 0], [0.12, -30, 'out']] },
    ],
  },
  // On top of trotting.
  chase: {
    clock: 'time',
    tracks: [
      { on: 'head', ch: 'z', wave: { amp: 0.03, per: 0.3, bias: 0.03 } },
      { on: 'root', ch: 'rx', wave: { amp: 6, per: 0.36 } },
      { on: 'tail', ch: 'rx', wave: { amp: 8, per: 0.36, bias: -18 } },
    ],
  },
  bite: {
    clock: 'time',
    tracks: [
      { on: 'head', ch: 'z', keys: [[0, 0], [0.16, -0.06, 'out'], [0.34, 0.12, 'out'], [0.5, 0.05, 'inOut']] },
      { on: 'head', ch: 'rx', keys: [[0, 0], [0.16, -24, 'out'], [0.34, 16, 'in']] },
      { on: 'head', ch: 'rz', wave: { amp: 13, per: 0.14 } },
      { on: 'root', ch: 'squash', keys: [[0, 0], [0.16, -0.14, 'out'], [0.36, 0.08, 'out'], [0.5, 0]] },
    ],
  },
  happy: {
    clock: 'time',
    tracks: [
      { on: 'root', ch: 'y', wave: { amp: 0.09, per: 0.5, abs: true } },
      { on: 'root', ch: 'ry', wave: { amp: 14, per: 0.5 } },
      { on: 'tail', ch: 'ry', wave: { amp: 48, per: 0.22 } },
    ],
  },
  // Nose to the floor.
  sniff: {
    clock: 'time',
    tracks: [
      { on: 'head', ch: 'rx', keys: [[0, 0], [0.3, 30, 'out']] },
      { on: 'head', ch: 'y', keys: [[0, 0], [0.3, -0.06, 'out']] },
      { on: 'head', ch: 'ry', wave: { amp: 40, per: 1.3 } },
      { on: 'tail', ch: 'ry', wave: { amp: 10, per: 1.3 } },
    ],
  },
}; // prettier-ignore

/** Everything that all dogs have in common; what may be tuned about them counts for every breed. */
export const DOG: Pick<Person, 'speed' | 'person'> = {
  speed: { share: 0.6 },
  person: {
    contact: 'yields',
    hurries: ['chase', 'bite'],
    brain: {
      use: 'hunter',
      with: {
        rest: [1.5, 5],
        roam: [2, 9],
        sight: 5,
        view: 0.4226,
        eye: 0.6,
        notice: 0.35,
        giveUp: 7.5,
        reach: 0.55,
        bite: 0.45,
        happy: 1.5,
        puzzled: 2,
        calm: 0.55,
        repath: 0.8,
      },
    },
  },
};

/** Moves a part back, so that the dog stands with its middle where others bump into it. */
function back(part: Part, by: number): Part {
  const shift = ([x, y, z]: V3): V3 => [x, y, z - by];
  return part.shape.kind === 'tube' ? { ...part, shape: { ...part.shape, path: part.shape.path.map(shift) } } : { ...part, at: shift(part.at ?? [0, 0, 0]) };
}

function dog(breed: Breed, size: Person['size']): Person {
  const { legs, head, ahead } = breed;
  const [width, height, long] = breed.body;
  const [side, front, top] = [width / 2 - 0.045, long / 2 - 0.075, legs + height];
  const leg = (x: number, z: number) => ({ pivot: [x, legs + 0.04, z - ahead] as const });
  return {
    ...DOG,
    id: breed.id,
    name: breed.name,
    size,
    model: {
      colours: breed.colours,
      joints: {
        head: { pivot: [0, top - head * 0.1, long / 2 - ahead] },
        tail: { pivot: [0, top - 0.05, -long / 2 + 0.03 - ahead] },
        legFL: leg(side, front),
        legFR: leg(-side, front),
        legBL: leg(side, -front),
        legBR: leg(-side, -front),
      },
      parts: partsOf(breed).map((part) => back(part, ahead)),
      motions: {
        move: { clip: 'trot' },
        sit: { clip: 'sit' },
        notice: { clip: 'notice', mark: 'alert', sound: 'bark' },
        chase: { clip: 'chase', mark: 'alert', sound: 'bark', every: 1.7 },
        bite: { clip: 'bite', mark: 'alert', sound: 'attack' },
        happy: { clip: 'happy', sound: 'yap' },
        puzzled: { clip: 'sniff', mark: 'question', sound: 'whine' },
      },
    },
    clips,
  };
}

export const breeds: Person[] = [
  dog(
    { id: 'shiba', name: '柴犬', colours: { coat: '#e79a4f', light: '#fff1da', dark: '#3a2a22', collar: '#d7263d' }, body: [0.27, 0.25, 0.46], legs: 0.16, head: 0.26, snout: 0.08, ears: 'pointed', tail: 'curled', ahead: 0.095 },
    { width: 0.3, depth: 0.75, height: 0.61 },
  ),
  dog(
    { id: 'dachshund', name: '臘腸狗', colours: { coat: '#8d4f2f', light: '#d49a66', dark: '#33201a', collar: '#3f88c5' }, body: [0.21, 0.19, 0.64], legs: 0.08, head: 0.2, snout: 0.11, ears: 'floppy', tail: 'thin', ahead: 0.03 },
    { width: 0.28, depth: 1.06, height: 0.36 },
  ),
  dog(
    { id: 'bulldog', name: '法國鬥牛犬', colours: { coat: '#5d6370', light: '#efe9de', dark: '#23252c', collar: '#ffb648' }, body: [0.31, 0.27, 0.4], legs: 0.11, head: 0.3, snout: 0.05, ears: 'bat', tail: 'stub', ahead: 0.105 },
    { width: 0.36, depth: 0.67, height: 0.62 },
  ),
  dog(
    { id: 'poodle', name: '貴賓狗', colours: { coat: '#c98a5b', light: '#e2a878', dark: '#3a2a22', collar: '#ff8fa3' }, body: [0.26, 0.25, 0.38], legs: 0.18, head: 0.23, snout: 0.09, ears: 'floppy', tail: 'pompom', ahead: 0.05, curly: true },
    { width: 0.32, depth: 0.74, height: 0.6 },
  ),
  dog(
    { id: 'husky', name: '哈士奇', colours: { coat: '#6d7f99', light: '#ffffff', dark: '#20262f', collar: '#35b3a4' }, body: [0.29, 0.27, 0.54], legs: 0.2, head: 0.27, snout: 0.1, ears: 'pointed', tail: 'bushy', ahead: 0.075 },
    { width: 0.3, depth: 0.93, height: 0.68 },
  ),
]; // prettier-ignore
