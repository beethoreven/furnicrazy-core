export const clamp = (value: number, low: number, high: number) => (value < low ? low : value > high ? high : value);

/** Only `Math.sqrt` is exactly specified by ECMAScript; `hypot`, `sin` and `cos` may differ between engines. */
export const length = (x: number, y: number) => Math.sqrt(x * x + y * y);

function smallSine(x: number) {
  const q = x * x;
  return x * (1 - (q / 6) * (1 - (q / 20) * (1 - (q / 42) * (1 - q / 72))));
}

/** Rotates a unit vector. Uses only exactly specified operations, so every engine gets the same bits. */
export function rotate(ux: number, uy: number, angle: number): [number, number] {
  const eighth = smallSine(angle / 4);
  const halfCos = 1 - 2 * smallSine(angle / 4) ** 2;
  const halfSin = 2 * eighth * Math.sqrt(1 - eighth * eighth);
  const cos = 1 - 2 * halfSin * halfSin;
  const sin = 2 * halfSin * halfCos;
  const x = ux * cos - uy * sin;
  const y = ux * sin + uy * cos;
  const l = length(x, y);
  return [x / l, y / l];
}

/** Positions leave the rules at this precision, and sight is judged at the same precision. */
export const toCentimetre = (value: number) => Math.round(value * 100) / 100;

export const FACING_STEPS = 256;
export function facingToStep(ux: number, uy: number) {
  const step = Math.round((Math.atan2(uy, ux) / (2 * Math.PI)) * FACING_STEPS);
  return (step + FACING_STEPS) % FACING_STEPS;
}
const FACINGS = Array.from({ length: FACING_STEPS }, (_, step) => rotate(1, 0, (step / FACING_STEPS) * 2 * Math.PI));
export const stepToFacing = (step: number): [number, number] => [...FACINGS[step]!];
