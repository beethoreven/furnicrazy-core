import { builtInEffects, builtInVictories } from '../src/effects.ts';
import type { ActionDef, Kind, Mode } from '../src/model.ts';
import { defineRules, type Rules } from '../src/rules.ts';
import { BASE, DOOR_SECONDS, HIDE_SECONDS } from './base.ts';
import { fridge } from './furniture/fridge.ts';
import { pouf } from './furniture/pouf.ts';
import { sofa } from './furniture/sofa.ts';
import { vacuum } from './furniture/vacuum.ts';
import { washer } from './furniture/washer.ts';
import { classic } from './modes.ts';
import { adult } from './npc/adult.ts';
import { baby } from './npc/baby.ts';
import { cabinet_low } from './objects/cabinet_low.ts';
import { counter } from './objects/counter.ts';
import { house_door } from './objects/house_door.ts';
import { loft } from './objects/loft.ts';
import { shelf_tall } from './objects/shelf_tall.ts';
import { sliding_door } from './objects/sliding_door.ts';
import { tea_table } from './objects/tea_table.ts';
import { tv_board } from './objects/tv_board.ts';
import type { FixedObject, Furniture, Person } from './types.ts';
import { builtInBrains, builtInReactions } from '../src/people.ts';

export * from './base.ts';
export * from './houses.ts';
export * from './modes.ts';
export * from './settings.ts';
export * from './shared_looks.ts';
export type * from './types.ts';

export const allFurniture: Furniture[] = [vacuum, sofa, fridge, pouf, washer];
export const allNpcs: Person[] = [baby, adult];
export const allObjects: FixedObject[] = [counter, shelf_tall, cabinet_low, tea_table, tv_board, sliding_door, house_door, loft];
export const objectRules = Object.fromEntries(allObjects.map((o) => [o.rules.id, o.rules]));

/** What players may pick and what decoys are made of. */
export const readyFurniture = () => allFurniture.filter((f) => f.ready).map((f) => f.id);

const HIDE: ActionDef = {
  id: 'hide',
  cooldown: 0,
  interruptedBy: ['damage', 'move'],
  retryAfter: 0,
  reveals: false,
  phases: [{ name: 'channel', seconds: HIDE_SECONDS, move: 0, exit: [{ use: 'self.hide' }] }],
};
const SLIDE_DOOR: ActionDef = {
  id: 'door.slide',
  cooldown: 0.3,
  interruptedBy: ['damage', 'move'],
  retryAfter: 0.5,
  reveals: true,
  blindToTarget: true,
  phases: [{ name: 'channel', seconds: DOOR_SECONDS, move: 0, each: [{ use: 'target.slide', with: { seconds: DOOR_SECONDS } }] }],
};

function actionsOf(f: Furniture): ActionDef[] {
  const shared = { interruptedBy: ['forced'], retryAfter: 1, reveals: true };
  const actions: ActionDef[] = [
    {
      id: `${f.id}.dizzy`,
      ...shared,
      retryAfter: 0,
      interruptedBy: [],
      cooldown: 0,
      phases: [{ name: 'dizzy', seconds: f.tune?.dizzySeconds ?? BASE.dizzySeconds, move: 0 }],
    },
  ];
  if (f.attack) actions.push({ id: `${f.id}.attack`, ...shared, ...f.attack });
  if (f.skill) actions.push({ id: `${f.id}.skill`, ...shared, ...f.skill });
  if (f.jump) {
    const { seconds, climb } = f.jump;
    const reach = climb ? { enter: [{ use: 'self.stepUp', with: { to: climb } }], exit: [{ use: 'self.stepUp' }] } : {};
    actions.push({ id: `${f.id}.jump`, ...shared, cooldown: 0.15, retryAfter: 0, phases: [{ name: 'air', seconds, move: 1, ...reach }] });
  }
  return actions;
}

function kindOf(f: Furniture): Kind {
  const { safeFall, dizzySeconds: _, ...tuned } = { ...BASE, ...f.tune };
  const slots: Kind['slots'] = { hide: 'hide' };
  for (const slot of ['attack', 'skill', 'jump'] as const) if (f[slot]) slots[slot] = `${f.id}.${slot}`;
  return { id: f.id, ...f.size, ...tuned, slots, fall: { safe: safeFall, action: `${f.id}.dizzy` } };
}

function personKind(p: Person): Kind {
  const { safeFall, dizzySeconds: _, ...shared } = BASE;
  return { id: p.id, ...p.size, ...shared, speed: p.speed, stepUp: 0, slots: {}, fall: { safe: safeFall, action: HIDE.id }, npc: p.person };
}

export function makeRules(mode: Mode = classic): Rules {
  return defineRules({
    actions: [HIDE, SLIDE_DOOR, ...allFurniture.flatMap(actionsOf)],
    kinds: [...allFurniture.map(kindOf), ...allNpcs.map(personKind)],
    effects: builtInEffects,
    victories: builtInVictories,
    brains: builtInBrains,
    reactions: builtInReactions,
    mode,
  });
}
export { problemsWith } from './check_house.ts';
