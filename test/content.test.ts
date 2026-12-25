import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  allFurniture,
  allHouses,
  allNpcs,
  allFloors,
  allObjects,
  classic,
  demoHouse,
  extras,
  houses,
  makeRules,
  objectRules,
  practiceHouse,
  roomSettings,
} from '../content/index.ts';
import { builtInEffects, builtInEndings, defineRules, loadScene, type SceneFile } from '../src/index.ts';

const load = (change: (file: any) => void) => {
  const file = structuredClone(demoHouse) as SceneFile;
  change(file);
  return () => loadScene(JSON.stringify(file), objectRules);
};

describe('content', () => {
  it('is never named by the rules', () => {
    const names = [
      ...allFurniture.map((f) => f.id),
      ...allNpcs.map((n) => n.id),
      ...allObjects.map((o) => o.rules.id),
      classic.id,
      ...extras.map((e) => e.id),
      ...allHouses.map((h) => h.id),
    ];
    for (const file of readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'))) {
      const text = readFileSync(`src/${file}`, 'utf8');
      for (const name of names) expect(text.includes(`'${name}`), `${file} names ${name}`).toBe(false);
    }
  });

  it('gives every piece of furniture the same abilities, so that what differs stands in one place', () => {
    const { kinds, actions } = makeRules(classic, {});
    for (const { id } of allNpcs) delete kinds[id];
    for (const key of ['mass', 'speed', 'turn', 'hp', 'stepUp', 'sight', 'eye', 'doorSeconds', 'hop'] as const) {
      expect(new Set(Object.values(kinds).map((k) => k[key])).size, key).toBe(1);
    }
    for (const what of ['hide', 'jump', 'dizzy']) {
      expect(new Set(Object.keys(kinds).map((id) => JSON.stringify(actions[`${id}.${what}`]!.phases))).size, what).toBe(1);
    }
  });

  it('gives every finished piece an attack and a special attack, and says what they do', () => {
    for (const f of allFurniture.filter((x) => x.ready)) {
      for (const slot of ['attack', 'skill'] as const) expect(f[slot]?.about, `${f.id}.${slot}`).toMatch(/^[^a-z]{3,20}$/i);
      expect(f.model.sockets?.tell, f.id).toBeDefined();
    }
  });

  it('says in English whatever players read in Chinese', () => {
    const lost: string[] = [];
    const look = (value: unknown, at: string, isEnglish: boolean) => {
      if (typeof value === 'string' && isEnglish && (value === '' || /\p{Script=Han}/u.test(value))) lost.push(at);
      if (typeof value !== 'object' || value === null) return;
      for (const [key, inner] of Object.entries(value)) look(inner, `${at}.${key}`, isEnglish || key === 'en');
      const { en } = value as { en?: object };
      for (const key of ['name', 'about', 'building', 'credit']) if (en && key in value && !(key in en)) lost.push(`${at}.en.${key}`);
    };
    // A house keeps its name in its scene.
    const files = [practiceHouse, ...houses].map(({ scene, ...file }) => ({ name: scene.name, ...file }));
    look({ allFurniture, allFloors, allObjects, extras, files, roomSettings }, 'content', false);
    expect(lost).toEqual([]);
  });

  it('has every motion that its models refer to', () => {
    for (const f of allFurniture)
      for (const slot of ['attack', 'skill'] as const) if (f[slot]) expect(f.model.motions?.[slot], `${f.id}.${slot}`).toBeDefined();
  });

  it('has openings wide enough for all furniture', () => {
    const widest = Math.max(...allFurniture.map((f) => Math.max(f.size.width, f.size.depth))) * 100;
    for (const wall of allHouses.flatMap((h) => h.walls))
      for (const o of wall.openings ?? []) if (o.id !== 'front') expect(o.to - o.from).toBeGreaterThan(widest);
  });

  it('reports a misspelt behaviour with its place', () => {
    const bad = {
      id: 'x',
      cooldown: 0,
      interruptedBy: [],
      retryAfter: 0,
      reveals: true,
      phases: [{ name: 'a', seconds: 1, move: 0, exit: [{ use: 'self.hidee' }] }],
    };
    expect(() =>
      defineRules({ actions: [bad], kinds: [], effects: builtInEffects, endings: builtInEndings, brains: [], reactions: [], mode: classic }),
    ).toThrow('x.phases[0].exit[0]: unknown effect "self.hidee"');
  });
});

describe('scene files', () => {
  it('of every house we bring ourselves are sound', () => {
    for (const house of allHouses) expect(() => loadScene(JSON.stringify(house), objectRules), house.id).not.toThrow();
  });

  it('load as they are', () => {
    expect(load(() => {})().movers.map((m) => m.id)).toEqual(['door_1', 'door_2']);
  });

  const broken: [string, (f: any) => void, string][] = [
    [
      'an unknown field',
      (f) => {
        f.onLoad = 'x';
      },
      'Unrecognized key',
    ],
    [
      'a link as a look',
      (f) => {
        f.walls[0].look = 'https://x';
      },
      'walls.outer.look',
    ],
    [
      'a fraction of a centimetre',
      (f) => {
        f.objects[0].at[0] = 1.5;
      },
      'objects.counter_1.at.0',
    ],
    [
      'an object that is really a property of every object',
      (f) => {
        f.objects[0].object = 'constructor';
      },
      'unknown object "constructor"',
    ],
    [
      'too many objects',
      (f) => {
        f.objects = Array(301).fill(f.objects[0]);
      },
      'objects',
    ],
    [
      'steps that are too high',
      (f) => {
        f.stairs[1].steps = 5;
      },
      'each step is 30 cm high',
    ],
    [
      'a stair that misses its goal',
      (f) => {
        f.stairs[0].area[1] = 90;
      },
      'does not meet',
    ],
    [
      'a zone inside a counter',
      (f) => {
        f.zones[0].area = [20, 20, 200, 200];
      },
      'overlaps "counter_1"',
    ],
    [
      'a stretched shelf',
      (f) => {
        f.objects[1].size = [300, 40];
      },
      'cannot have this size',
    ],
    [
      'an opening outside its wall',
      (f) => {
        f.walls[1].openings[0].to = 5000;
      },
      'walls',
    ],
    [
      'the same id twice',
      (f) => {
        f.objects[1].id = 'counter_1';
      },
      'already used',
    ],
    [
      'storeys that leave no room to stand',
      (f) => {
        f.storeys.push({ id: 'upper', floor: 200 });
      },
      'must lie at least 260 cm above',
    ],
    [
      'a future version',
      (f) => {
        f.formatVersion = 2;
      },
      'formatVersion',
    ],
  ];
  for (const [name, change, message] of broken) it(`refuse ${name}`, () => expect(load(change)).toThrow(message));
  it('refuse text that is not JSON', () => expect(() => loadScene('{', objectRules)).toThrow('not valid JSON'));
});
