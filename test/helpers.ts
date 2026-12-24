import { allFurniture, classic, demoHouse, makeRules, objectRules, type Numbers } from '../content/index.ts';
import {
  compileScene,
  createWorld,
  makeActor,
  makeBody,
  rotate,
  sceneSchema,
  step,
  type Body,
  type Intent,
  type SceneFile,
  type World,
  type Mode,
  type Rules,
} from '../src/index.ts';

import { paperHouse } from './scenes/paper_house.ts';
import { twoStoreys } from './scenes/two_storeys.ts';

/** Tests count on the numbers in the files, whatever has been published since. */
export const rules = makeRules(classic, {});
/** The rules of another mode, without its end. */
export const endlessRules = (mode: Mode, numbers: Numbers = {}) => {
  const r = makeRules(mode, numbers);
  for (const v of Object.values(r.victories)) r.victories[v.name] = { ...v, decide: () => null };
  return r;
};
export const scene = (file: SceneFile) => compileScene(sceneSchema.parse(file), objectRules);
export const house = scene(demoHouse);
/** Rooms in a row behind sliding doors. */
export const longHouse = scene(paperHouse);
/** With an upstairs, and a hole over the stairs. */
export const tallHouse = scene(twoStoreys);
export const kinds = allFurniture.filter((f) => f.ready).map((f) => f.id);

const storey = 'ground';
/** An empty 12 x 10 m room, with whatever the test adds. */
export const room = (more: Partial<SceneFile> = {}) =>
  scene({
    format: 'scene',
    formatVersion: 1,
    id: 'room',
    name: 'room',
    author: 'test',
    size: [1200, 1000],
    storeys: [{ id: storey, floor: 0 }],
    surfaces: [{ id: 'floor', storey, area: [0, 0, 1200, 1000], look: 'plank' }],
    walls: [
      {
        id: 'outer',
        storey,
        path: [
          [0, 0],
          [1200, 0],
          [1200, 1000],
          [0, 1000],
          [0, 0],
        ],
        thickness: 20,
        height: 240,
        look: 'plaster',
      },
    ],
    objects: [],
    stairs: [],
    zones: [{ id: 'all', surface: 'floor', area: [20, 20, 1160, 960], max: 50 }],
    entrances: [],
    players: [2, 8],
    ...more,
  });

export const worldOf = (s = room()): World => createWorld(s, 1);
let nextId = 1;
export function put(
  world: World,
  kind: string,
  x: number,
  y: number,
  o: { player?: boolean; hidden?: boolean; z?: number; on?: string; turn?: number; id?: number; hp?: number } = {},
): Body {
  const k = rules.kinds[kind]!;
  const actor = o.player === false ? null : makeActor(k);
  if (actor && o.hidden === false) actor.hidden = false;
  if (actor && o.hp) actor.hp = o.hp;
  const body = makeBody(k, o.id ?? nextId++, x, y, o.z ?? 0, o.on ?? 'floor', rotate(1, 0, o.turn ?? 0), actor);
  world.bodies.push(body);
  return body;
}
export const decoy = (world: World, kind: string, x: number, y: number, o: Parameters<typeof put>[4] = {}) => put(world, kind, x, y, { ...o, player: false });
export const still: Intent = { mx: 0, my: 0 };

/** Runs the match without its victory rule, so that a test may use a single player. */
const endless = endlessRules(classic);
export function run(world: World, seconds: number, intents: (t: number, tick: number) => [Body, Intent][] = () => [], by: Rules = endless) {
  const events: World['events'] = [];
  for (let i = 0; i < Math.round(seconds * world.hz); i++) {
    step(world, by, new Map(intents(i / world.hz, i).map(([b, intent]) => [b.id, intent])));
    events.push(...world.events);
  }
  return events;
}
export const walk = (body: Body, mx: number, my: number) => (): [Body, Intent][] => [[body, { mx, my }]];
/** Holds the key for things of the house, and maybe a direction. */
export const hold =
  (body: Body, mx = 0, my = 0) =>
  (): [Body, Intent][] => [[body, { mx, my, use: true }]];
/** Presses once on the first tick. */
export const press =
  (body: Body, slot: Intent['press']) =>
  (_t: number, tick: number): [Body, Intent][] => [[body, tick === 0 ? { ...still, press: slot } : still]];
