import { builtInEffects, builtInVictories } from '../src/effects.ts';
import type { ActionDef, Kind, Mode } from '../src/model.ts';
import { builtInBrains, builtInReactions } from '../src/people.ts';
import { defineRules, type Rules } from '../src/rules.ts';
import { BASE } from './base.ts';
import { classic } from './modes.ts';
import { PUBLISHED, tuned, type Numbers } from './tuning.ts';
import type { Furniture, Person } from './types.ts';

export * from './base.ts';
export * from './characters.ts';
export { problemsWith } from './check_house.ts';
export * from './houses.ts';
export * from './materials.ts';
export * from './modes.ts';
export * from './settings.ts';
export * from './shared_looks.ts';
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

type Shared = ReturnType<typeof tuned>['shared'];

function actionsOf(f: Furniture, shared: Shared): ActionDef[] {
  const usual = { interruptedBy: ['forced'], retryAfter: 1, reveals: true };
  const actions: ActionDef[] = [
    hide(f.id, f.tune?.hideSeconds ?? shared.hideSeconds),
    {
      id: `${f.id}.dizzy`,
      ...usual,
      retryAfter: 0,
      interruptedBy: [],
      cooldown: 0,
      phases: [{ name: 'dizzy', seconds: f.tune?.dizzySeconds ?? shared.dizzySeconds, move: 0 }],
    },
  ];
  if (f.attack) actions.push({ id: `${f.id}.attack`, ...usual, ...f.attack });
  if (f.skill) actions.push({ id: `${f.id}.skill`, ...usual, ...f.skill });
  if (f.jump) {
    const { seconds, climb } = f.jump;
    const reach = climb ? { enter: [{ use: 'self.stepUp', with: { to: climb } }], exit: [{ use: 'self.stepUp' }] } : {};
    actions.push({ id: `${f.id}.jump`, ...usual, cooldown: 0.15, retryAfter: 0, phases: [{ name: 'air', seconds, move: 1, ...reach }] });
  }
  return actions;
}

function kindOf(f: Furniture, shared: Shared): Kind {
  const { safeFall, dizzySeconds: _, hideSeconds: __, ...body } = { ...shared, ...f.tune };
  const slots: Kind['slots'] = { hide: `${f.id}.hide` };
  for (const slot of ['attack', 'skill', 'jump'] as const) if (f[slot]) slots[slot] = `${f.id}.${slot}`;
  return { id: f.id, ...f.size, ...body, hop: f.jump?.height ?? 0, slots, fall: { safe: safeFall, action: `${f.id}.dizzy` } };
}

/** People have nothing to do with what is tuned for furniture. */
function personKind(p: Person): Kind {
  const { safeFall, dizzySeconds: _, hideSeconds: __, ...body } = BASE;
  const { sight = body.sight } = p.person.brain.with as { sight?: number };
  return { id: p.id, ...p.size, ...body, sight, hop: 0, speed: p.speed, stepUp: 0, slots: {}, fall: { safe: safeFall, action: slideDoor.id }, npc: p.person };
}

/** The rules of a match: the content with `numbers` on top, played in `mode`. */
export function makeRules(mode: Mode = classic, numbers: Numbers = PUBLISHED): Rules {
  const content = tuned(numbers, mode);
  const { shared, furniture, people } = content;
  return defineRules({
    actions: [slideDoor, ...furniture.flatMap((f) => actionsOf(f, shared))],
    kinds: [...furniture.map((f) => kindOf(f, shared)), ...people.map(personKind)],
    effects: builtInEffects,
    victories: builtInVictories,
    brains: builtInBrains,
    reactions: builtInReactions,
    mode: content.mode,
  });
}
