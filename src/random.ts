/** Plain numbers, so a world with its generators can be copied as JSON. */
export type RandomState = [number, number, number, number];

/**
 * Where the chance in a match comes from: a number, from which everything can be repeated, or a function that draws a fresh
 * state for every stream. A match among people needs the latter: whoever knows the number knows how the house was furnished.
 */
export type Seed = number | ((stream: string) => RandomState);
export const randomFor = (seed: Seed, stream: string): RandomState => (typeof seed === 'number' ? seedRandom(seed, stream) : seed(stream));

export function seedRandom(seed: number, stream: string): RandomState {
  let h = seed | 0;
  for (let i = 0; i < stream.length; i++) h = Math.imul(h ^ stream.charCodeAt(i), 0x01000193);
  const state: RandomState = [h, h ^ 0x9e3779b9, 0x243f6a88, 1];
  for (let i = 0; i < 12; i++) nextRandom(state);
  return state;
}

/** sfc32. Returns a number in [0, 1). */
export function nextRandom(state: RandomState): number {
  let [a, b, c, d] = state;
  const t = (((a + b) | 0) + d) | 0;
  d = (d + 1) | 0;
  a = b ^ (b >>> 9);
  b = (c + (c << 3)) | 0;
  c = (c << 21) | (c >>> 11);
  c = (c + t) | 0;
  state[0] = a;
  state[1] = b;
  state[2] = c;
  state[3] = d;
  return (t >>> 0) / 4294967296;
}
