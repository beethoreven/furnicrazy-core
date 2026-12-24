import { describe, expect, it } from 'vitest';
import {
  allFloors,
  allFurniture,
  allHouses,
  classic,
  extras,
  modeWith,
  allObjects,
  allWallLooks,
  ANY,
  houseFor,
  houses,
  makeRules,
  practiceHouse,
  type Part,
} from '../content/index.ts';
import { createMatch, distanceTo, floorOf, rotate, type Scene } from '../src/index.ts';
import { kinds, scene } from './helpers.ts';

const CELL = 0.2;
/** Half the width of the widest furniture: it goes wherever a disc of this size goes. */
const HALF = Math.max(...allFurniture.map((f) => Math.max(f.size.width, f.size.depth))) / 2;
/** From one place to the next: two steps of a stair at most. */
const RISE = 0.51;

/** For every floor, how much of it the widest furniture can get to from the largest room, with every door open. */
function reached(house: Scene) {
  const doors = new Set(house.movers.map((m) => m.id));
  const columns = Math.ceil(house.size[0] / CELL);
  const rows = Math.ceil(house.size[1] / CELL);
  const middle = (cell: number): [number, number] => [((cell % columns) + 0.5) * CELL, (Math.floor(cell / columns) + 0.5) * CELL];
  const ground = house.storeys.map((floor, storey) => {
    const here = house.solids.filter((s) => s.storey === storey);
    const toStandOn = here.filter((s) => s.stand && (s.top <= floor + 1e-6 || /^stairs_\d+\.\d+$/.test(s.id)));
    const inTheWay = here.filter((s) => s.blocksMove && !toStandOn.includes(s) && !doors.has(s.id));
    return Array.from({ length: columns * rows }, (_, cell) => {
      const [x, y] = middle(cell);
      const z = Math.max(...toStandOn.filter((s) => distanceTo(s, x, y) < 1e-6).map((s) => s.top));
      // One can only step onto what can be stood on, however low the rest is.
      return inTheWay.some((s) => s.top > z + (s.stand ? 0.26 : 1e-3) && distanceTo(s, x, y) < HALF) ? -Infinity : z;
    });
  });
  const regions: Set<number>[] = [];
  const size = columns * rows;
  const seen = new Set<number>();
  for (let start = 0; start < size * house.storeys.length; start++) {
    if (seen.has(start) || !Number.isFinite(ground[Math.floor(start / size)]![start % size]!)) continue;
    const region = new Set([start]);
    // A set can grow while it is walked through.
    for (const at of region) {
      seen.add(at);
      const cell = at % size;
      const z = ground[Math.floor(at / size)]![cell]!;
      for (const [next, isBeside] of [
        [cell - columns, true],
        [cell + columns, true],
        [cell - 1, cell % columns > 0],
        [cell + 1, cell % columns < columns - 1],
      ] as const) {
        if (!isBeside) continue;
        ground.forEach((g, storey) => {
          if (Math.abs((g[next] ?? -Infinity) - z) <= RISE) region.add(storey * size + next);
        });
      }
    }
    regions.push(region);
  }
  const main = regions.toSorted((a, b) => b.size - a.size)[0]!;
  return house.surfaces
    .filter((s) => house.storeys.includes(s.top))
    .map(({ id, top, area: [x0, y0, x1, y1] }) => {
      const storey = house.storeys.indexOf(top);
      const cells = Array.from({ length: size }, (_, cell) => cell).filter((cell) => {
        const [x, y] = middle(cell);
        return x > x0 && x < x1 && y > y0 && y < y1;
      });
      return { id, share: cells.filter((cell) => main.has(storey * size + cell)).length / cells.length };
    });
}

describe('every house', () => {
  for (const file of allHouses) {
    it(`${file.id}: the widest furniture gets into every room`, () => {
      for (const { id, share } of reached(scene(file))) expect(share, id).toBeGreaterThan(0.05);
    });
  }

  it('is drawn with floors and walls that there are', () => {
    const [floors, walls] = [allFloors, allWallLooks].map((list) => new Set(list.map((l) => l.id)));
    for (const { id, surfaces, walls: fences } of allHouses) {
      for (const s of surfaces) expect(floors!.has(s.look), `${id}.${s.id}: ${s.look}`).toBe(true);
      for (const w of fences) expect(walls!.has(w.look), `${id}.${w.id}: ${w.look}`).toBe(true);
    }
  });

  it('has a front door for the adult', () => {
    for (const { id, entrances } of allHouses) expect(entrances.map((e) => e.tags), id).toContainEqual(['adult']); // prettier-ignore
  });

  it('holds a full match with nearly all of its decoys, and leaves most of the floor free', () => {
    const eight = Array.from({ length: 8 }, (_, i) => kinds[i % kinds.length]!);
    for (const rules of [classic, modeWith(extras.map((e) => e.id))]) {
      for (const { scene: file } of houses) {
        const house = scene(file);
        const { world } = createMatch(house, makeRules(rules, {}), eight, kinds, 4);
        const pieces = world.bodies.filter((b) => !b.npc);
        expect(pieces.length, file.id).toBeGreaterThan(8 + 0.9 * ((rules.decoys * floorOf(house)) / 100));
        const taken = pieces.reduce((sum, b) => sum + 4 * b.hx * b.hy, 0);
        expect(taken / floorOf(house), file.id).toBeLessThan(0.07);
      }
    }
  });
});

describe('the houses to choose from', () => {
  it('are all larger than the one to practise in, and all different', () => {
    const small = floorOf(scene(practiceHouse.scene));
    for (const { scene: file } of houses) expect(floorOf(scene(file)), file.id).toBeGreaterThan(3 * small);
    expect(new Set(allHouses.map((h) => h.id)).size).toBe(allHouses.length);
  });

  it('are left to chance among those that suit the number of players, never the same twice in a row', () => {
    for (let players = 2; players <= 8; players++) {
      const suited = houses.filter(({ suits: [least, most] }) => players >= least && players <= most).map((h) => h.scene.id);
      expect(suited.length).toBeGreaterThan(1);
      const drawn = new Set<string>();
      let before: string | undefined;
      for (let seed = 0; seed < 60; seed++) {
        const { id } = houseFor(ANY, Math.imul(seed + 1, 2_654_435_761) >>> 1, players, before);
        expect(suited).toContain(id);
        expect(id).not.toBe(before);
        drawn.add((before = id));
      }
      expect([...drawn].toSorted()).toEqual(suited.toSorted());
    }
  });

  it('are taken by name otherwise', () => {
    const { id } = houses.at(-1)!.scene;
    expect(houseFor(id, 5, 2, id).id).toBe(id);
  });
});

/** The box around a part, turned the way the part is. */
function cornersOf({ shape, at = [0, 0, 0], rot = [0, 0, 0] }: Part) {
  const boxes: [low: number[], high: number[]][] = [];
  const upright = (rx: number, h: number, rz = rx) => boxes.push([[-rx, 0, -rz], [rx, h, rz]]); // prettier-ignore
  if (shape.kind === 'box' || shape.kind === 'ball') upright(shape.size[0] / 2, shape.size[1], shape.size[2] / 2);
  if (shape.kind === 'cyl') upright(Math.max(shape.r, shape.rTop ?? 0), shape.h);
  if (shape.kind === 'lathe') upright(Math.max(...shape.profile.map(([r]) => r)), Math.max(...shape.profile.map(([, y]) => y)));
  if (shape.kind === 'tube') for (const p of shape.path) boxes.push([p.map((v) => v - shape.r), p.map((v) => v + shape.r)]);
  const turn = (a: number, b: number, degrees: number): [number, number] => {
    const [cos, sin] = rotate(1, 0, (degrees / 180) * Math.PI);
    return [a * cos - b * sin, a * sin + b * cos];
  };
  return boxes.flatMap((box) =>
    Array.from({ length: 8 }, (_, i) => {
      let [x, y, z] = [box[i & 1]![0]!, box[(i >> 1) & 1]![1]!, box[(i >> 2) & 1]![2]!];
      [x, y] = turn(x, y, rot[2]);
      [z, x] = turn(z, x, rot[1]);
      [y, z] = turn(y, z, rot[0]);
      return [x + at[0], y + at[1], z + at[2]] as const;
    }),
  );
}

it('nothing is drawn larger than what others bump into', () => {
  const HAIR = 0.03;
  /** Flowers and the like may stand on top. */
  const DECORATION = 0.15;
  for (const { rules, model } of allObjects) {
    for (const part of model?.parts ?? []) {
      for (const [x, y, z] of cornersOf(part)) {
        const place = `${rules.id}: ${part.paint} at ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`;
        expect(Math.abs(x), place).toBeLessThanOrEqual(rules.size[0] / 200 + HAIR);
        expect(Math.abs(z), place).toBeLessThanOrEqual(rules.size[1] / 200 + HAIR);
        expect(y, place).toBeLessThanOrEqual(rules.top / 100 + DECORATION);
      }
    }
  }
});
