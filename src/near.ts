import type { Solid, World } from './model.ts';

/** Side of a cell, metres. */
const CELL = 2;
/** Which parts of a house are where, so that nobody has to go through all of them for what is close by. */
interface Plan {
  columns: number;
  rows: number;
  /** For every cell whatever reaches into it, as places in the list of solids. */
  cells: number[][];
  byId: Map<string, Solid>;
  /** In which search each was found last, so that nothing is returned twice. */
  found: Uint32Array;
  search: number;
}
/** Worked out once per house. The key is the list of its solids, which stays the same object for a whole match. */
const plans = new WeakMap<World['solids'], Plan>();

const cellAt = (v: number, count: number) => Math.min(count - 1, Math.max(0, Math.floor(v / CELL)));

function planOf(world: Pick<World, 'solids' | 'movers'>): Plan {
  const known = plans.get(world.solids);
  if (known) return known;
  const { solids } = world;
  const movers = new Map(world.movers.map((m) => [m.id, m]));
  const columns = Math.max(1, Math.ceil(Math.max(...solids.map((s) => s.x + s.hx)) / CELL));
  const rows = Math.max(1, Math.ceil(Math.max(...solids.map((s) => s.y + s.hy)) / CELL));
  const cells = Array.from({ length: columns * rows }, (): number[] => []);
  solids.forEach((s, i) => {
    const halfX = s.hx * Math.abs(s.ux) + s.hy * Math.abs(s.uy) + s.r;
    const halfY = s.hx * Math.abs(s.uy) + s.hy * Math.abs(s.ux) + s.r;
    // What slides is wherever it can be.
    const mover = movers.get(s.id);
    const [x0, x1] = mover ? [mover.homeX, mover.homeX + mover.travelX] : [s.x, s.x];
    const [y0, y1] = mover ? [mover.homeY, mover.homeY + mover.travelY] : [s.y, s.y];
    for (let row = cellAt(Math.min(y0, y1) - halfY, rows); row <= cellAt(Math.max(y0, y1) + halfY, rows); row++) {
      for (let column = cellAt(Math.min(x0, x1) - halfX, columns); column <= cellAt(Math.max(x0, x1) + halfX, columns); column++) {
        cells[row * columns + column]!.push(i);
      }
    }
  });
  const plan: Plan = { columns, rows, cells, byId: new Map(solids.map((s) => [s.id, s])), found: new Uint32Array(solids.length), search: 0 };
  plans.set(solids, plan);
  return plan;
}

/** Everything that may come closer than `reach` to (x, y), and a little more, in the order of the house. */
export function solidsAround(world: World, x: number, y: number, reach: number): Solid[] {
  const plan = planOf(world);
  const { columns, rows, cells, found } = plan;
  const search = ++plan.search;
  const list: number[] = [];
  const [left, right] = [cellAt(x - reach, columns), cellAt(x + reach, columns)];
  for (let row = cellAt(y - reach, rows); row <= cellAt(y + reach, rows); row++) {
    for (let column = left; column <= right; column++) {
      for (const i of cells[row * columns + column]!) {
        if (found[i] === search) continue;
        found[i] = search;
        list.push(i);
      }
    }
  }
  return list.sort((a, b) => a - b).map((i) => world.solids[i]!);
}

/** How many parts of a house there are where most of them come together. */
export const mostTogether = (house: Pick<World, 'solids' | 'movers'>) => Math.max(...planOf(house).cells.map((cell) => cell.length));

export const solidById = (world: World, id: string): Solid => planOf(world).byId.get(id)!;
