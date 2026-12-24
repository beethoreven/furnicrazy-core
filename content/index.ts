import { builtInEffects, builtInEndings } from '../src/effects.ts';
import type { ActionDef, Kind, Mode } from '../src/model.ts';
import { builtInBrains, builtInReactions } from '../src/people.ts';
import { defineRules, type Rules } from '../src/rules.ts';
import { BASE, type Abilities } from './base.ts';
import { classic } from './modes.ts';
import { PUBLISHED, tuned, type Numbers, type Tuned } from './tuning.ts';
import type { Person } from './types.ts';

export * from './base.ts';
export * from './characters.ts';
export { problemsWith } from './check_house.ts';
export * from './houses.ts';
export * from './marks.ts';
export * from './materials.ts';
export * from './modes.ts';
export { breeds } from './npc/dogs.ts';
export * from './settings.ts';
export * from './shared_looks.ts';
export * from './things.ts';
export * from './tuning.ts';
export type * from './types.ts';

const hide = (id: string, seconds: number): ActionDef => ({
  id: `${id}.hide`,
  cooldown: 0,
  interruptedBy: ['damage', 'move'],
  retryAfter: 0,
  reveals: false,
  phases: [{ name: 'channel', seconds, move: 0, exit: [{ use: 'self.hide' }] }],
});
/** Starts over for as long as the key is down; how fast the panel goes is up to who pulls. */
const slideDoor: ActionDef = {
  id: 'door.slide',
  cooldown: 0,
  interruptedBy: ['damage'],
  retryAfter: 0,
  reveals: true,
  blindToTarget: true,
  whileHeld: true,
  phases: [{ name: 'channel', seconds: 1, move: 0, each: [{ use: 'target.slide' }] }],
};

const usual = { interruptedBy: ['forced'], retryAfter: 1, reveals: true };
const jump = (id: string, { jumpSeconds, jumpClimb }: Abilities): ActionDef => ({
  id: `${id}.jump`,
  ...usual,
  cooldown: 0.15,
  retryAfter: 0,
  phases: [
    {
      name: 'air',
      seconds: jumpSeconds,
      move: 1,
      ...(jumpClimb > 0 && { enter: [{ use: 'self.stepUp', with: { to: jumpClimb } }], exit: [{ use: 'self.stepUp' }] }),
    },
  ],
});
const dizzy = (id: string, { dizzySeconds: seconds }: Abilities): ActionDef => ({
  id: `${id}.dizzy`,
  ...usual,
  retryAfter: 0,
  interruptedBy: [],
  cooldown: 0,
  phases: [{ name: 'dizzy', seconds, move: 0 }],
});

function actionsOf(f: Tuned, shared: Abilities): ActionDef[] {
  const abilities = { ...shared, ...f.own };
  return [
    hide(f.id, abilities.hideSeconds),
    dizzy(f.id, abilities),
    jump(f.id, abilities),
    ...(['attack', 'skill'] as const).flatMap((slot) => {
      const move = f[slot];
      return move ? [{ id: `${f.id}.${slot}`, ...usual, cooldown: move.cooldown, phases: move.phases }] : [];
    }),
  ];
}

const bodyOf = ({ speed, turn, stepUp, doorSeconds, sight, eye, hp, mass }: Abilities) => ({ speed, turn, stepUp, doorSeconds, sight, eye, hp, mass });
function kindOf(f: Tuned, shared: Abilities): Kind {
  const abilities = { ...shared, ...f.own };
  const slots: Kind['slots'] = { hide: `${f.id}.hide`, jump: `${f.id}.jump` };
  for (const slot of ['attack', 'skill'] as const) if (f[slot]) slots[slot] = `${f.id}.${slot}`;
  const fall = { safe: abilities.safeFall, action: `${f.id}.dizzy` };
  return { id: f.id, ...f.size, ...bodyOf(abilities), hop: abilities.jumpHeight, slots, fall };
}

/** People have nothing to do with what is tuned for furniture. */
function personKind(p: Person, shared: Abilities): Kind {
  const { sight = BASE.sight } = p.person.brain.with as { sight?: number };
  const fall = { safe: BASE.safeFall, action: slideDoor.id };
  return {
    id: p.id,
    ...p.size,
    ...bodyOf(BASE),
    sight,
    hop: 0,
    speed: typeof p.speed === 'number' ? p.speed : p.speed.share * shared.speed,
    stepUp: 0,
    slots: {},
    fall,
    npc: p.person,
  };
}

/** The rules of a match: the content with `numbers` on top, played in `mode`. */
export function makeRules(mode: Mode = classic, numbers: Numbers = PUBLISHED): Rules {
  const content = tuned(numbers, mode);
  const { shared, furniture, people } = content;
  return defineRules({
    actions: [slideDoor, ...furniture.flatMap((f) => actionsOf(f, shared))],
    kinds: [...furniture.map((f) => kindOf(f, shared)), ...people.map((p) => personKind(p, shared))],
    effects: builtInEffects,
    endings: builtInEndings,
    brains: builtInBrains,
    reactions: builtInReactions,
    mode: content.mode,
  });
}
