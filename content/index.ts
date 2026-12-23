import { builtInEffects, builtInVictories } from '../src/effects.ts';
import type { ActionDef, Kind, Mode } from '../src/model.ts';
import { builtInBrains, builtInReactions } from '../src/people.ts';
import { defineRules, type Rules } from '../src/rules.ts';
import { BASE, type COMMON } from './base.ts';
import { classic } from './modes.ts';
import { PUBLISHED, tuned, type Numbers } from './tuning.ts';
import type { Furniture, Person } from './types.ts';

export * from './base.ts';
export * from './characters.ts';
export { problemsWith } from './check_house.ts';
export * from './houses.ts';
export * from './modes.ts';
export * from './settings.ts';
export * from './shared_looks.ts';
export * from './tuning.ts';
export type * from './types.ts';

const hide = ({ hideSeconds }: typeof COMMON): ActionDef => ({
  id: 'hide',
  cooldown: 0,
  interruptedBy: ['damage', 'move'],
  retryAfter: 0,
  reveals: false,
  phases: [{ name: 'channel', seconds: hideSeconds, move: 0, exit: [{ use: 'self.hide' }] }],
});
const slideDoor = ({ doorSeconds }: typeof COMMON): ActionDef => ({
  id: 'door.slide',
  cooldown: 0.3,
  interruptedBy: ['damage', 'move'],
  retryAfter: 0.5,
  reveals: true,
  blindToTarget: true,
  phases: [{ name: 'channel', seconds: doorSeconds, move: 0, each: [{ use: 'target.slide', with: { seconds: doorSeconds } }] }],
});

type Shared = ReturnType<typeof tuned>['shared'];

function actionsOf(f: Furniture, shared: Shared): ActionDef[] {
  const usual = { interruptedBy: ['forced'], retryAfter: 1, reveals: true };
  const actions: ActionDef[] = [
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
  const { safeFall, dizzySeconds: _, ...body } = { ...shared, ...f.tune };
  const slots: Kind['slots'] = { hide: 'hide' };
  for (const slot of ['attack', 'skill', 'jump'] as const) if (f[slot]) slots[slot] = `${f.id}.${slot}`;
  return { id: f.id, ...f.size, ...body, hop: f.jump?.height ?? 0, slots, fall: { safe: safeFall, action: `${f.id}.dizzy` } };
}

/** People have nothing to do with what is tuned for furniture. */
function personKind(p: Person): Kind {
  const { safeFall, dizzySeconds: _, ...body } = BASE;
  const { sight = body.sight } = p.person.brain.with as { sight?: number };
  return { id: p.id, ...p.size, ...body, sight, hop: 0, speed: p.speed, stepUp: 0, slots: {}, fall: { safe: safeFall, action: 'hide' }, npc: p.person };
}

/** The rules of a match: the content with `numbers` on top, played in `mode`. */
export function makeRules(mode: Mode = classic, numbers: Numbers = PUBLISHED): Rules {
  const content = tuned(numbers, mode);
  const { shared, common, furniture, people } = content;
  return defineRules({
    actions: [hide(common), slideDoor(common), ...furniture.flatMap((f) => actionsOf(f, shared))],
    kinds: [...furniture.map((f) => kindOf(f, shared)), ...people.map(personKind)],
    effects: builtInEffects,
    victories: builtInVictories,
    brains: builtInBrains,
    reactions: builtInReactions,
    mode: content.mode,
  });
}
