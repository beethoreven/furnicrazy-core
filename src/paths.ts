import { length } from './math.ts';
import type { World } from './model.ts';
import { covers, distanceTo, outerRadius } from './shapes.ts';
import { storeyOf } from './storeys.ts';

/** Distance between two neighbouring places, metres. */
const CELL = 0.3;
/** Room a person needs to each side. */
const CLEARANCE = 0.26;
/** Highest rise from one place to the next: two steps of a stair, as places lie further apart than steps. */
const RISE = 0.51;

interface Net {
  columns: number;
  rows: number;
  /** Height of the ground per storey and cell; NaN where nobody can stand. */
  ground: Float32Array[];
}

/** Worked out once per house. The key is the list of fixed things, which stays the same object for a whole match. */
const nets = new WeakMap<World['solids'], Net>();

/** Where people can walk: floors and stairs. Doors do not count as closed, and furniture is walked around by nobody. */
function netOf(world: World): Net {
  const known = nets.get(world.solids);
  if (known) return known;
  const doors = new Set(world.movers.map((m) => m.id));
  const floors = world.solids.filter((s) => s.stand && s.top <= world.storeys[s.storey]! + 1e-6);
  const width = Math.max(...floors.map((s) => s.x + s.hx));
  const depth = Math.max(...floors.map((s) => s.y + s.hy));
  const columns = Math.ceil(width / CELL);
  const rows = Math.ceil(depth / CELL);
  const ground = world.storeys.map((floor, storey) => {
    const cells = new Float32Array(columns * rows).fill(Number.NaN);
    const here = world.solids.filter((s) => s.storey === storey);
    // The steps of a stair are numbered; other things to stand on, such as a counter, are not for people.
    const steps = here.filter((s) => s.stand && s.top > floor + 1e-6 && /\.\d+$/.test(s.id));
    const walls = here.filter((s) => s.blocksMove && s.top > floor + 1e-6 && !steps.includes(s) && !doors.has(s.id));
    /** Visits the cells whose middle lies within `reach` of a solid. */
    const around = (s: (typeof here)[number], reach: number, visit: (cell: number, x: number, y: number) => void) => {
      const r = outerRadius(s) + reach;
      for (let row = Math.max(0, Math.floor((s.y - r) / CELL)); row < Math.min(rows, Math.ceil((s.y + r) / CELL)); row++) {
        for (let column = Math.max(0, Math.floor((s.x - r) / CELL)); column < Math.min(columns, Math.ceil((s.x + r) / CELL)); column++) {
          visit(row * columns + column, (column + 0.5) * CELL, (row + 0.5) * CELL);
        }
      }
    };
    for (const s of [...floors.filter((f) => f.storey === storey), ...steps]) {
      around(s, 0, (cell, x, y) => {
        if (covers(s, x, y)) cells[cell] = s.top;
      });
    }
    for (const s of walls) {
      around(s, CLEARANCE, (cell, x, y) => {
        if (distanceTo(s, x, y) < CLEARANCE) cells[cell] = Number.NaN;
      });
    }
    return cells;
  });
  const net = { columns, rows, ground };
  nets.set(world.solids, net);
  return net;
}

const WAYS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/** The standable place nearest to a point on its storey, or -1. */
function placeNear(net: Net, storey: number, x: number, y: number) {
  const { columns, rows, ground } = net;
  let best = -1;
  let nearest = Infinity;
  for (let i = 0; i < columns * rows; i++) {
    if (Number.isNaN(ground[storey]![i]!)) continue;
    const d = length((i % columns) * CELL + CELL / 2 - x, Math.floor(i / columns) * CELL + CELL / 2 - y);
    if (d < nearest) {
      nearest = d;
      best = storey * columns * rows + i;
    }
  }
  return best;
}

/** The way from one point to another as x, y, z triples, or an empty list if there is none. */
export function findPath(world: World, from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }): number[] {
  const net = netOf(world);
  const { columns, rows, ground } = net;
  const size = columns * rows;
  const start = placeNear(net, storeyOf(world.storeys, from.z), from.x, from.y);
  const goal = placeNear(net, storeyOf(world.storeys, to.z), to.x, to.y);
  if (start < 0 || goal < 0) return [];

  const heightOf = (n: number) => ground[Math.floor(n / size)]![n % size]!;
  const columnOf = (n: number) => (n % size) % columns;
  const rowOf = (n: number) => Math.floor((n % size) / columns);
  const guess = (n: number) => length(columnOf(n) - columnOf(goal), rowOf(n) - rowOf(goal)) + Math.abs(heightOf(n) - heightOf(goal)) * 2;
  const cost = new Map([[start, 0]]);
  const before = new Map<number, number>();
  const open = new Heap();
  open.push(start, guess(start));
  const done = new Set<number>();
  while (open.size > 0) {
    const at = open.pop();
    if (at === goal) break;
    if (done.has(at)) continue;
    done.add(at);
    for (const [dx, dy] of WAYS) {
      const column = columnOf(at) + dx;
      const row = rowOf(at) + dy;
      if (column < 0 || row < 0 || column >= columns || row >= rows) continue;
      const cell = row * columns + column;
      for (let storey = 0; storey < ground.length; storey++) {
        const z = ground[storey]![cell]!;
        if (Number.isNaN(z) || Math.abs(z - heightOf(at)) > RISE) continue;
        // No cutting of corners.
        const free = (c: number, r: number) =>
          !Number.isNaN(ground[Math.floor(at / size)]![r * columns + c]!) || !Number.isNaN(ground[storey]![r * columns + c]!);
        if (dx !== 0 && dy !== 0 && !(free(column, rowOf(at)) && free(columnOf(at), row))) continue;
        const next = storey * size + cell;
        const total = cost.get(at)! + length(dx, dy);
        if (total >= (cost.get(next) ?? Infinity)) continue;
        cost.set(next, total);
        before.set(next, at);
        open.push(next, total + guess(next));
      }
    }
  }
  if (start !== goal && !before.has(goal)) return [];
  const path: number[] = [];
  for (let n: number | undefined = goal; n !== undefined; n = before.get(n)) path.unshift((columnOf(n) + 0.5) * CELL, (rowOf(n) + 0.5) * CELL, heightOf(n));
  return path;
}

/** Hands out the entry with the least weight first. */
class Heap {
  private readonly items: number[] = [];
  private readonly weights: number[] = [];

  get size() {
    return this.items.length;
  }

  push(item: number, weight: number) {
    let i = this.items.push(item) - 1;
    this.weights.push(weight);
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (this.weights[up]! <= this.weights[i]!) break;
      this.swap(i, up);
      i = up;
    }
  }

  pop(): number {
    const first = this.items[0]!;
    const last = this.items.length - 1;
    this.swap(0, last);
    this.items.pop();
    this.weights.pop();
    for (let i = 0; ;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let least = i;
      if (l < last && this.weights[l]! < this.weights[least]!) least = l;
      if (r < last && this.weights[r]! < this.weights[least]!) least = r;
      if (least === i) return first;
      this.swap(i, least);
      i = least;
    }
  }

  private swap(a: number, b: number) {
    [this.items[a], this.items[b]] = [this.items[b]!, this.items[a]!];
    [this.weights[a], this.weights[b]] = [this.weights[b]!, this.weights[a]!];
  }
}
