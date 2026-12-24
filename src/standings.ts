import type { World } from './model.ts';
import type { Rules } from './rules.ts';

/** How somebody did in a match. */
export interface Standing {
  body: number;
  kind: string;
  /** Opponents broken. */
  broke: number;
  /** Still whole at the end. */
  survived: boolean;
  /** Never broken, in a mode that gives points for that. */
  unbroken: boolean;
  points: number;
  /** 1 is best. The same number of points is the same place, and the places after it are left out. */
  place: number;
}

/** Everybody who was in the match, most points first. */
export function standings(world: World, { mode }: Rules): Standing[] {
  const whole = world.bodies.filter((b) => b.actor).map((b) => ({ body: b.id, kind: b.kind, survived: true }));
  // Whoever lasted longer is listed first among equals.
  const isWhole = new Set(whole.map((w) => w.body));
  const broken = world.debris
    .filter((d) => !isWhole.has(d.id))
    .toReversed()
    .map((d) => ({ body: d.id, kind: d.kind, survived: false }));
  const everybody = [...whole, ...broken].map((one) => {
    const broke = world.broke[one.body] ?? 0;
    // Whoever was ever broken has left something behind.
    const unbroken = mode.points.unbroken > 0 && !world.debris.some((d) => d.id === one.body);
    const points = broke * mode.points.broke + (one.survived ? mode.points.survived : 0) + (unbroken ? mode.points.unbroken : 0);
    return { ...one, broke, unbroken, points };
  });
  return everybody.map((one) => ({ ...one, place: 1 + everybody.filter((other) => other.points > one.points).length })).sort((a, b) => a.place - b.place);
}
