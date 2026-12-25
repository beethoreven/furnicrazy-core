import { ContentError, createMatch, loadScene, MOST_WORK, type Effort, type SceneFile } from '../src/index.ts';
import { allFloors, allWallLooks } from './materials.ts';
import { classic, extras, makeRules, modeWith, objectRules, readyFurniture } from './index.ts';

const PLAYERS = 8;
/** Draws with which the most crowded match has to work out. More would only keep the server busy. */
const SEEDS = [1, 2, 3];

const STAIR = 'steps';
const FLOORS = new Set(allFloors.map((f) => f.id));
const WALLS = new Set(allWallLooks.map((w) => w.id));
/** Floors and walls are drawn by what they are called. Anything else would look like something that it is not, or like nothing. */
function unknownLooks({ surfaces, walls, stairs }: SceneFile): string[] {
  const wrong = (list: string, items: { id: string; look: string }[], isKnown: (look: string) => boolean) =>
    items.filter((i) => !isKnown(i.look)).map((i) => `${list}.${i.id}: unknown look "${i.look}"`);
  return [
    ...wrong('surfaces', surfaces, (look) => FLOORS.has(look)),
    ...wrong('walls', walls, (look) => WALLS.has(look)),
    ...wrong('stairs', stairs, (look) => look === STAIR),
  ];
}

/** What keeps a house file from being played: it has to be sound, and hold a full match in every mode. Empty if nothing does. */
export function problemsWith(text: string): string[] {
  try {
    const scene = loadScene(text, objectRules);
    const unknown = unknownLooks(JSON.parse(text) as SceneFile);
    if (unknown.length > 0) return unknown;
    const kinds = readyFurniture();
    const picks = Array.from({ length: PLAYERS }, (_, i) => kinds[i % kinds.length]!);
    // One check is one piece of work, however many matches it tries out.
    const effort: Effort = { left: MOST_WORK.needed };
    for (const mode of [classic, modeWith(extras.map((e) => e.id))]) createMatch(scene, makeRules({ ...mode, decoys: 0 }), picks, kinds, 1, effort);
    // What players pick is up to them: it also has to work out when all of them are what takes up the most floor.
    const rules = makeRules({ ...classic, decoys: 0 });
    const floorOf = (kind: string) => rules.kinds[kind]!.width * rules.kinds[kind]!.depth;
    const largest = kinds.toSorted((a, b) => floorOf(b) - floorOf(a))[0]!;
    for (const seed of SEEDS)
      createMatch(
        scene,
        rules,
        Array.from({ length: PLAYERS }, () => largest),
        kinds,
        seed,
        effort,
      );
    return [];
  } catch (error) {
    if (error instanceof ContentError) return error.issues;
    throw error;
  }
}
