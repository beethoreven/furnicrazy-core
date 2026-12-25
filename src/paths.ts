import { length } from './math.ts';
import type { World } from './model.ts';
import { covers, distanceTo, type Placed } from './shapes.ts';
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
  /** What a search notes down for every place. Kept, as a new one for every search would be most of its work. */
  notes: { search: number; seen: Uint32Array; done: Uint32Array; shut: Uint32Array; cost: Float64Array; before: Int32Array };
}

/** Worked out once per house and clearance. The key is the list of fixed things, which stays the same object for a whole match. */
const nets = new WeakMap<World['solids'], Map<number, Net>>();

/** Where one can walk who needs `clearance` to each side: floors and stairs. Doors do not count as closed, and furniture is not in here, as it moves. */
function netOf(world: World, clearance: number): Net {
  const all = nets.get(world.solids) ?? new Map<number, Net>();
  const known = all.get(clearance);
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
    for (const s of [...floors.filter((f) => f.storey === storey), ...steps]) {
      around({ columns, rows }, s, 0, (cell, x, y) => {
        if (covers(s, x, y)) cells[cell] = s.top;
      });
    }
    for (const s of walls) {
      around({ columns, rows }, s, clearance, (cell, x, y) => {
        // At the head of a stair one stands higher than the wall below it.
        if (s.top > cells[cell]! && distanceTo(s, x, y) < clearance) cells[cell] = Number.NaN;
      });
    }
    return cells;
  });
  const places = columns * rows * ground.length;
  const [seen, done, shut] = [new Uint32Array(places), new Uint32Array(places), new Uint32Array(places)];
  const net: Net = { columns, rows, ground, notes: { search: 0, seen, done, shut, cost: new Float64Array(places), before: new Int32Array(places) } };
  nets.set(world.solids, all.set(clearance, net));
  return net;
}

/** Visits the cells whose middle may lie within `reach` of a shape. */
function around({ columns, rows }: Pick<Net, 'columns' | 'rows'>, s: Placed, reach: number, visit: (cell: number, x: number, y: number) => void) {
  // The upright box around it: a circle around a long wall would take in half of the house.
  const halfX = s.hx * Math.abs(s.ux) + s.hy * Math.abs(s.uy) + s.r + reach;
  const halfY = s.hx * Math.abs(s.uy) + s.hy * Math.abs(s.ux) + s.r + reach;
  for (let row = Math.max(0, Math.floor((s.y - halfY) / CELL)); row < Math.min(rows, Math.ceil((s.y + halfY) / CELL)); row++) {
    for (let column = Math.max(0, Math.floor((s.x - halfX) / CELL)); column < Math.min(columns, Math.ceil((s.x + halfX) / CELL)); column++) {
      visit(row * columns + column, (column + 0.5) * CELL, (row + 0.5) * CELL);
    }
  }
}

/** Works out beforehand where one can walk. Otherwise the first who looks for a way holds everybody up in the middle of a match. */
export function prepareWays(world: World, clearance = CLEARANCE) {
  netOf(world, clearance);
}

type Point = { x: number; y: number; z: number };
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
function placeNear({ columns, rows, ground }: Net, storey: number, x: number, y: number) {
  const [column, row] = [Math.floor(x / CELL), Math.floor(y / CELL)];
  // Nothing outside a square is nearer than what was found inside, so the whole house is hardly ever looked through.
  for (let reach = 4; ; reach *= 4) {
    let best = -1;
    let nearest = Infinity;
    for (let r = Math.max(0, row - reach); r <= Math.min(rows - 1, row + reach); r++) {
      for (let c = Math.max(0, column - reach); c <= Math.min(columns - 1, column + reach); c++) {
        if (Number.isNaN(ground[storey]![r * columns + c]!)) continue;
        const d = length((c + 0.5) * CELL - x, (r + 0.5) * CELL - y);
        if (d < nearest) {
          nearest = d;
          best = (storey * rows + r) * columns + c;
        }
      }
    }
    if (nearest <= reach * CELL || reach > columns + rows) return best;
  }
}

export interface Search {
  /** Metres that are kept free to each side. */
  clearance?: number;
  /** How many places are looked at before giving up. */
  most?: number;
  /** Things to walk around, and how far from them, metres. */
  avoid?: (Placed & { z: number })[];
  berth?: number;
}
/** The way from one point to another as x, y, z triples, or an empty list if there is none. */
export function findPath(world: World, from: Point, to: Point, { clearance = CLEARANCE, most = Infinity, avoid = [], berth = 0 }: Search = {}): number[] {
  const net = netOf(world, clearance);
  const { columns, rows, ground } = net;
  const size = columns * rows;
  const start = placeNear(net, storeyOf(world.storeys, from.z), from.x, from.y);
  const goal = placeNear(net, storeyOf(world.storeys, to.z), to.x, to.y);
  if (start < 0 || goal < 0) return [];

  const heightOf = (n: number) => ground[Math.floor(n / size)]![n % size]!;
  const columnOf = (n: number) => (n % size) % columns;
  const rowOf = (n: number) => Math.floor((n % size) / columns);
  const [goalColumn, goalRow, goalHeight] = [columnOf(goal), rowOf(goal), heightOf(goal)];
  const guess = (column: number, row: number, z: number) => length(column - goalColumn, row - goalRow) + Math.abs(z - goalHeight) * 2;
  const { notes } = net;
  const { seen, done, shut, cost, before } = notes;
  const search = ++notes.search;
  for (const s of avoid) {
    const storey = storeyOf(world.storeys, s.z) * size;
    around(net, s, berth, (cell, x, y) => {
      if (distanceTo(s, x, y) < berth) shut[storey + cell] = search;
    });
  }
  seen[start] = search;
  cost[start] = 0;
  before[start] = -1;
  const open = new Heap();
  open.push(start, guess(columnOf(start), rowOf(start), heightOf(start)));
  let looked = 0;
  while (open.size > 0) {
    const at = open.pop();
    if (at === goal) break;
    if (done[at] === search) continue;
    if (looked++ >= most) return [];
    done[at] = search;
    const here = ground[Math.floor(at / size)]!;
    const [fromColumn, fromRow, fromCell] = [columnOf(at), rowOf(at), at % size];
    for (const [dx, dy] of WAYS) {
      const column = fromColumn + dx;
      const row = fromRow + dy;
      if (column < 0 || row < 0 || column >= columns || row >= rows) continue;
      const cell = row * columns + column;
      // The two places beside a slanting step: no cutting of corners.
      const beside = fromCell + dx;
      const below = fromCell + dy * columns;
      for (let storey = 0; storey < ground.length; storey++) {
        const there = ground[storey]!;
        const z = there[cell]!;
        // Nowhere to stand is no number, and nothing compares with that.
        if (!(Math.abs(z - here[fromCell]!) <= RISE)) continue;
        if (dx !== 0 && dy !== 0) {
          if (Number.isNaN(here[beside]!) && Number.isNaN(there[beside]!)) continue;
          if (Number.isNaN(here[below]!) && Number.isNaN(there[below]!)) continue;
        }
        const next = storey * size + cell;
        if (shut[next] === search) continue;
        const total = cost[at]! + (dx !== 0 && dy !== 0 ? Math.SQRT2 : 1);
        if (seen[next] === search && total >= cost[next]!) continue;
        seen[next] = search;
        cost[next] = total;
        before[next] = at;
        open.push(next, total + guess(column, row, z));
      }
    }
  }
  if (seen[goal] !== search) return [];
  const path: number[] = [];
  for (let n = goal; n >= 0; n = before[n]!) path.push(heightOf(n), (rowOf(n) + 0.5) * CELL, (columnOf(n) + 0.5) * CELL);
  return path.reverse();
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
