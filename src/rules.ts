import { z } from 'zod';
import type { ActionDef, Body, Kind, Mode, Ref, RunningAction, World } from './model.ts';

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
export interface Victory<P = any> {
  name: string;
  params: z.ZodType<P>;
  /** Body ids of the winners, or null while the match goes on. */
  decide(world: World, params: P): number[] | null;
}
export const effect = <P>(e: Effect<P>) => e;
export const victory = <P>(v: Victory<P>) => v;

export interface Rules {
  actions: Record<string, ActionDef>;
  kinds: Record<string, Kind>;
  effects: Record<string, Effect>;
  victories: Record<string, Victory>;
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
export function defineRules(content: { actions: ActionDef[]; kinds: Kind[]; effects: Effect[]; victories: Victory[]; mode: Mode }): Rules {
  const issues: string[] = [];
  const actions = structuredClone(content.actions);
  const mode = structuredClone(content.mode);
  const rules: Rules = {
    actions: table(actions, (a) => a.id, 'action', issues),
    kinds: table(content.kinds, (k) => k.id, 'kind', issues),
    effects: table(content.effects, (e) => e.name, 'effect', issues),
    victories: table(content.victories, (v) => v.name, 'victory', issues),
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
  for (const kind of content.kinds) {
    for (const [slot, id] of [...Object.entries(kind.slots), ['fall', kind.fall.action]] as [string, string][]) {
      if (!Object.hasOwn(rules.actions, id)) issues.push(`${kind.id}.${slot}: unknown action "${id}"`);
    }
  }
  check(mode.victory, rules.victories, `${mode.id}.victory`, 'victory');
  if (issues.length > 0) throw new ContentError(issues);
  return rules;
}
