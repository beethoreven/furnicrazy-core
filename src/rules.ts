import { z } from 'zod';
import type { ActionDef, Body, Kind, Mode, Npc, Ref, RunningAction, World } from './model.ts';

/** What a behaviour sees while an action runs. `progress` goes from just above 0 to 1 over the phase. */
export interface EffectContext {
  world: World;
  rules: Rules;
  body: Body;
  action: RunningAction;
  progress: number;
}
export interface Effect<P = any> {
  name: string;
  params: z.ZodType<P>;
  run(context: EffectContext, params: P): void;
}
/** When a match is over before its time is up. */
export interface Ending<P = any> {
  name: string;
  params: z.ZodType<P>;
  isOver(world: World, params: P): boolean;
}
/** How one of the people lives, one tick at a time. */
export interface BrainContext {
  world: World;
  rules: Rules;
  body: Body;
  npc: Npc;
}
export interface Brain<P = any> {
  name: string;
  params: z.ZodType<P>;
  think(context: BrainContext, params: P): void;
}
/** What follows when furniture touches one of the people. */
export interface Reaction<P = any> {
  name: string;
  params: z.ZodType<P>;
  run(context: { world: World; rules: Rules; body: Body; person: Body }, params: P): void;
}
export const effect = <P>(e: Effect<P>) => e;
export const brain = <P>(b: Brain<P>) => b;
export const reaction = <P>(r: Reaction<P>) => r;
export const ending = <P>(e: Ending<P>) => e;

export interface Rules {
  actions: Record<string, ActionDef>;
  kinds: Record<string, Kind>;
  effects: Record<string, Effect>;
  endings: Record<string, Ending>;
  brains: Record<string, Brain>;
  reactions: Record<string, Reaction>;
  mode: Mode;
}

export class ContentError extends Error {
  readonly issues: string[];
  constructor(issues: string[]) {
    super(issues.join('\n'));
    this.issues = issues;
  }
}

const table = <T>(items: T[], key: (item: T) => string, what: string, issues: string[]) => {
  const out: Record<string, T> = {};
  for (const item of items) {
    if (Object.hasOwn(out, key(item))) issues.push(`${what} "${key(item)}" is defined twice`);
    out[key(item)] = item;
  }
  return out;
};

/**
 * Builds the rule set and checks every reference, so a misspelt name fails here and not in the middle of a match.
 * Parameters are checked and completed with their defaults once, here; behaviours receive them ready to use.
 */
export function defineRules(content: {
  actions: ActionDef[];
  kinds: Kind[];
  effects: Effect[];
  endings: Ending[];
  brains: Brain[];
  reactions: Reaction[];
  mode: Mode;
}): Rules {
  const issues: string[] = [];
  const actions = structuredClone(content.actions);
  const mode = structuredClone(content.mode);
  const kinds = structuredClone(content.kinds);
  const rules: Rules = {
    actions: table(actions, (a) => a.id, 'action', issues),
    kinds: table(kinds, (k) => k.id, 'kind', issues),
    effects: table(content.effects, (e) => e.name, 'effect', issues),
    endings: table(content.endings, (e) => e.name, 'ending', issues),
    brains: table(content.brains, (b) => b.name, 'brain', issues),
    reactions: table(content.reactions, (r) => r.name, 'reaction', issues),
    mode,
  };
  const check = (ref: Ref, known: Record<string, { params: z.ZodType }>, where: string, what: string) => {
    if (!Object.hasOwn(known, ref.use)) return void issues.push(`${where}: unknown ${what} "${ref.use}"`);
    const result = known[ref.use]!.params.safeParse(ref.with ?? {});
    if (result.success) ref.with = result.data;
    else for (const i of result.error.issues) issues.push(`${where}.with.${i.path.join('.')}: ${i.message}`);
  };
  for (const action of actions) {
    action.phases.forEach((phase, i) => {
      for (const moment of ['enter', 'each', 'exit'] as const) {
        phase[moment]?.forEach((ref, k) => check(ref, rules.effects, `${action.id}.phases[${i}].${moment}[${k}]`, 'effect'));
      }
    });
  }
  for (const kind of kinds) {
    if (kind.npc) check(kind.npc.brain, rules.brains, `${kind.id}.brain`, 'brain');
    for (const [slot, id] of [...Object.entries(kind.slots), ['fall', kind.fall.action]] as [string, string][]) {
      if (!Object.hasOwn(rules.actions, id)) issues.push(`${kind.id}.${slot}: unknown action "${id}"`);
    }
  }
  for (const kind of mode.people.flatMap((p) => p.kinds)) if (!Object.hasOwn(rules.kinds, kind)) issues.push(`${mode.id}.people: unknown kind "${kind}"`);
  mode.triggers.forEach((t, i) => t.do.forEach((ref, k) => check(ref, rules.reactions, `${mode.id}.triggers[${i}].do[${k}]`, 'reaction')));
  check(mode.ending, rules.endings, `${mode.id}.ending`, 'ending');
  if (issues.length > 0) throw new ContentError(issues);
  return rules;
}

/** The same rules for a match that never ends by itself: to try something out, or for a client, which is told when it is over. */
export const withoutEnd = (rules: Rules): Rules => ({
  ...rules,
  endings: Object.fromEntries(Object.entries(rules.endings).map(([id, e]) => [id, { ...e, isOver: () => false }])),
  mode: { ...rules.mode, seconds: null },
});
