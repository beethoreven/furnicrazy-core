import type { World } from './model.ts';

/** The storey that something at height `z` is on. A stair counts to the lower one until its last step. */
export function storeyOf(storeys: number[], z: number) {
  let on = 0;
  for (let i = 1; i < storeys.length; i++) if (z >= storeys[i]! - 0.01) on = i;
  return on;
}
export const sameStorey = (world: World, a: number, b: number) => storeyOf(world.storeys, a) === storeyOf(world.storeys, b);
