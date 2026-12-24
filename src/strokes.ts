import { TICKS_PER_SECOND } from './match.ts';
import { attackHit, attackThrow, directionsOf, type Area } from './effects.ts';
import { TOP_SPEED } from './ground.ts';
import type { Kind } from './model.ts';
import type { Rules } from './rules.ts';

/** One way in which an attack strikes. */
export interface Stroke {
  /** Things that are thrown fly out in some directions, given in radians to the side of straight ahead. */
  area: Area | { kind: 'thrown'; far: number; size: number; directions: number[] };
  damage: number;
  /** Metres that the body has dashed by the end of this phase, and that it is ahead by then if it also keeps walking. */
  dashed: number;
  ahead: number;
}

/** Times are played in whole ticks. */
const played = (seconds: number) => Math.max(1, Math.round(seconds * TICKS_PER_SECOND)) / TICKS_PER_SECOND;
/** Nobody walks quite straight and all the time. */
const WALKED = 0.5;

/** Everything that one of the attacks of a piece does to others. */
export function strokesOf(rules: Rules, id: string, slot: 'attack' | 'skill'): Stroke[] {
  const kind = rules.kinds[id];
  const strokes: Stroke[] = [];
  let ahead = 0;
  for (const phase of rules.actions[kind?.slots[slot] ?? '']?.phases ?? []) {
    const seconds = played(phase.seconds);
    const dashed = Math.min(TOP_SPEED, phase.dash ?? 0) * seconds;
    ahead += phase.dash === undefined ? kind!.speed * phase.move * WALKED * seconds : dashed;
    for (const ref of [...(phase.enter ?? []), ...(phase.each ?? []), ...(phase.exit ?? [])]) {
      if (ref.use === attackHit.name) {
        const { area, damage } = attackHit.params.parse(ref.with);
        strokes.push({ area, damage, dashed, ahead });
      } else if (ref.use === attackThrow.name) {
        const p = attackThrow.params.parse(ref.with);
        strokes.push({ area: { kind: 'thrown', far: p.far, size: p.size, directions: directionsOf(p) }, damage: p.damage, dashed, ahead });
      }
    }
  }
  return strokes;
}

/** How far one of its attacks goes beyond its front, for drawing it, metres. */
export const beyond = (rules: Rules, id: string, slot: 'attack' | 'skill') =>
  Math.max(0, ...strokesOf(rules, id, slot).map((s) => farOf(s, rules.kinds[id]!) - rules.kinds[id]!.depth / 2));

/** How far from the middle of a piece the area itself goes, metres. */
export function farOf({ area }: Stroke, { depth }: Kind): number {
  switch (area.kind) {
    case 'cone':
      return area.range;
    case 'sweep':
      return area.length + area.half;
    case 'around':
      return depth / 2 + area.grow;
    case 'thrust':
      return depth / 2 + area.reach;
    case 'thrown':
      return depth / 2 + area.far;
  }
}
