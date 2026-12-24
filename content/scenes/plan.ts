import { LIMITS, type SceneFile } from '../../src/scene/format.ts';
import { objectRules } from '../characters.ts';

/** x, y, width, depth; whole centimetres. */
export type Area = [number, number, number, number];
type Side = 'north' | 'east' | 'south' | 'west';

export interface Room {
  at: Area;
  floor: string;
  tags?: string[];
  /** No furniture stands here at the start. */
  bare?: boolean;
  /** Under the sky: walls between it and the rooms of the house look like they do from outside. */
  outdoors?: boolean;
  /** What stands between it and the outside, where that is not a wall of the house: a rail, a hedge. */
  edge?: { height: number; look: string };
}
/** A way from one room into the next. */
export interface Way {
  between: [string, string];
  /** Where its middle lies: x for a wall that runs west to east, y for one that runs north to south. */
  at: number;
  /** Usually wide enough for two to pass each other. */
  wide?: number;
  /** A sliding door in it, which needs as much unbroken wall beside it. */
  door?: boolean;
}
/** Rooms with nothing between them, or with something low. */
export interface Border {
  between: [string, string];
  /** Left out: nothing at all. */
  height?: number;
  look?: string;
}
export interface Thing {
  is: string;
  in: string;
  /** Stands with its back to this wall, its middle this far along the wall from the north or west end. */
  by?: [Side, number];
  /** Or stands free, its middle at this place in the room. */
  mid?: [number, number];
  turn?: 0 | 90 | 180 | 270;
  long?: number;
  /** Steps up to it on this side: how far along the side their middle is, and how wide they are. */
  steps?: { side: Side; along?: number; wide?: number };
}
export interface StoreyPlan {
  id: string;
  floor: number;
  rooms: Record<string, Room>;
  /** Places without a floor: over a stair, or open to the storey below. */
  holes?: Record<string, Area>;
  ways: Way[];
  borders?: Border[];
  things: Thing[];
  /** What the walls look like, inside and to the outside. */
  walls?: { inner?: string; outer?: string };
}
/** From one storey to the next. */
export interface Stair {
  from: string;
  to: string;
  at: Area;
  climb: Side;
  steps: number;
}
/** A house told by its rooms. Walls, openings and the places where furniture may stand follow from them. */
export interface Plan {
  id: string;
  name: string;
  storeys: StoreyPlan[];
  stairs?: Stair[];
  /** The front door, through which the adult comes. */
  front: { room: string; side: Side; at: number };
}

const INNER = 10;
const OUTER = 14;
const HEIGHT = 240;
/** A wall under the head of a stair ends here, or whoever climbs would run into its top. */
const UNDER_HEAD = 200;
const USUAL_WAY = 240;
const FRONT_DOOR = 100;
/** Kept between a wall and what stands with its back to it. */
const GAP = 2;
const MOST_OPENINGS = 8;
/** Steps up to something: how high each one is at most, how deep, and how wide. */
const STEP = 25;
const TREAD = 28;
const USUAL_STEPS = 90;

const overlap = (a0: number, a1: number, b0: number, b1: number): [number, number] => [Math.max(a0, b0), Math.min(a1, b1)];
const pair = (a: string, b: string) => [a, b].toSorted().join('|');

interface Line {
  /** Runs west to east at y = `at`, or north to south at x = `at`. */
  level: boolean;
  at: number;
  from: number;
  to: number;
  /** The two rooms on its sides; null is outside the house. */
  sides: [string | null, string | null];
  height: number;
  thickness: number;
  look: string;
}

/** The line where a stair meets the storey above. */
interface Head {
  level: boolean;
  at: number;
  from: number;
  to: number;
}
const headOf = ({ at: [x, y, w, d], climb }: Stair): Head =>
  climb === 'north' || climb === 'south'
    ? { level: true, at: climb === 'north' ? y : y + d, from: x, to: x + w }
    : { level: false, at: climb === 'west' ? x : x + w, from: y, to: y + d };

/** What separates rooms from each other and from the outside, piece by piece. */
function linesOf(storey: StoreyPlan, heads: Head[]): Line[] {
  const areas = Object.entries({ ...Object.fromEntries(Object.entries(storey.rooms).map(([id, r]) => [id, r.at])), ...storey.holes });
  const borders = new Map((storey.borders ?? []).map((b) => [pair(...b.between), b]));
  const isOutdoors = (id: string | null) => Boolean(id && storey.rooms[id]?.outdoors);
  const lines: Line[] = [];
  for (const level of [true, false]) {
    // Before: the rooms whose far edge lies on the line. After: those that begin at it.
    const edges = areas.map(([id, [x, y, w, d]]) =>
      level ? { id, near: y, far: y + d, from: x, to: x + w } : { id, near: x, far: x + w, from: y, to: y + d },
    );
    for (const at of new Set(edges.flatMap((e) => [e.near, e.far]))) {
      const before = edges.filter((e) => e.far === at);
      const after = edges.filter((e) => e.near === at);
      const stops = [...new Set([...before, ...after].flatMap((e) => [e.from, e.to]))].sort((a, b) => a - b);
      for (let i = 0; i + 1 < stops.length; i++) {
        const [from, to] = [stops[i]!, stops[i + 1]!];
        const here = (list: typeof edges) => list.find((e) => e.from <= from && e.to >= to)?.id ?? null;
        const sides: Line['sides'] = [here(before), here(after)];
        if (sides[0] === null && sides[1] === null) continue;
        const inside = sides[0] !== null && sides[1] !== null;
        const border = inside ? borders.get(pair(sides[0]!, sides[1]!)) : storey.rooms[(sides[0] ?? sides[1])!]?.edge;
        if (border && !border.height) continue;
        const isUnderHead = heads.some((h) => h.level === level && h.at === at && h.from < to && h.to > from);
        lines.push({
          level,
          at,
          from,
          to,
          sides,
          height: Math.min(border?.height ?? HEIGHT, isUnderHead ? UNDER_HEAD : HEIGHT),
          thickness: inside ? INNER : OUTER,
          look: border?.look ?? (inside && isOutdoors(sides[0]) === isOutdoors(sides[1]) ? storey.walls?.inner : storey.walls?.outer) ?? 'plaster',
        });
      }
    }
  }
  return lines;
}

/** One straight wall out of all lines of the same kind that follow each other. */
interface Run extends Omit<Line, 'sides'> {
  openings: { id: string; from: number; to: number }[];
  parts: Line[];
}
function runsOf(lines: Line[]): Run[] {
  const runs: Run[] = [];
  const kind = (l: Omit<Line, 'sides'>) => [l.level, l.at, l.height, l.thickness, l.look].join();
  for (const line of lines.toSorted((a, b) => Number(a.level) - Number(b.level) || a.at - b.at || a.from - b.from)) {
    const last = runs.at(-1);
    if (last && kind(last) === kind(line) && last.to === line.from) {
      last.to = line.to;
      last.parts.push(line);
    } else runs.push({ ...line, openings: [], parts: [line] });
  }
  return runs;
}

const TURN: Record<Side, 0 | 90 | 180 | 270> = { north: 0, east: 90, south: 180, west: 270 };

/** The part of a room that something takes up. */
function areaOf(thing: Thing, room: Area): { at: [number, number]; turn: 0 | 90 | 180 | 270; size: [number, number] } {
  const rules = objectRules[thing.is];
  if (!rules) throw new Error(`unknown object "${thing.is}"`);
  const size: [number, number] = [thing.long ?? rules.size[0], rules.size[1]];
  const [x, y, w, d] = room;
  if (thing.mid) return { at: [x + thing.mid[0], y + thing.mid[1]], turn: thing.turn ?? 0, size };
  const [side, along] = thing.by!;
  // Outer walls stand half inside the room, inner ones a little less; the same distance does for both.
  const back = OUTER / 2 + GAP + Math.ceil(size[1] / 2);
  const at: Record<Side, [number, number]> = {
    north: [x + along, y + back],
    south: [x + along, y + d - back],
    west: [x + back, y + along],
    east: [x + w - back, y + along],
  };
  return { at: at[side], turn: thing.turn ?? TURN[side], size };
}
const footprint = ({ at: [x, y], turn, size: [long, deep] }: ReturnType<typeof areaOf>): Area => {
  const [w, d] = turn % 180 === 0 ? [long, deep] : [deep, long];
  return [x - w / 2, y - d / 2, w, d];
};

const CELL = 20;
/** Furniture keeps this far from walls and things at the start, and this far from the middle of a way. */
const FROM_WALLS = 12;
const FROM_THINGS = 8;
const FROM_WAYS = 110;
const LEAST_ZONE = 110;
const MOST_ZONES = 4;
/** Floor for one piece of furniture, square centimetres. */
const PER_PIECE = 22_000;

/** Large rectangles of free floor, largest first. */
function freeAreas([x, y, w, d]: Area, taken: Area[]): Area[] {
  const [left, top] = [x + FROM_WALLS, y + FROM_WALLS];
  const columns = Math.floor((w - 2 * FROM_WALLS) / CELL);
  const rows = Math.floor((d - 2 * FROM_WALLS) / CELL);
  const free = Array.from({ length: rows }, () => Array.from({ length: columns }, () => true));
  for (const [tx, ty, tw, td] of taken) {
    const [r0, r1] = [Math.max(0, Math.floor((ty - top) / CELL)), Math.min(rows, Math.ceil((ty + td - top) / CELL))];
    const [c0, c1] = [Math.max(0, Math.floor((tx - left) / CELL)), Math.min(columns, Math.ceil((tx + tw - left) / CELL))];
    for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) free[r]![c] = false;
  }
  const found: Area[] = [];
  while (found.length < MOST_ZONES) {
    let best = { size: 0, r: 0, c: 0, rows: 0, columns: 0 };
    const height = Array.from({ length: columns }, () => 0);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < columns; c++) height[c] = free[r]![c] ? height[c]! + 1 : 0;
      for (let c = 0; c < columns; c++) {
        let low = height[c]!;
        for (let e = c; e < columns && low > 0; e++) {
          low = Math.min(low, height[e]!);
          const size = low * (e - c + 1);
          if (size > best.size && low * CELL >= LEAST_ZONE && (e - c + 1) * CELL >= LEAST_ZONE)
            best = { size, r: r - low + 1, c, rows: low, columns: e - c + 1 };
        }
      }
    }
    if (best.size === 0) break;
    found.push([left + best.c * CELL, top + best.r * CELL, best.columns * CELL, best.rows * CELL]);
    for (let r = best.r; r < best.r + best.rows; r++) for (let c = best.c; c < best.c + best.columns; c++) free[r]![c] = false;
  }
  return found;
}

/** Builds the scene file of a plan. Mistakes in a plan are found right here, by name. */
export function build(plan: Plan): SceneFile {
  const mistakes: string[] = [];
  const wrong = (text: string) => void mistakes.push(text);
  const all = plan.storeys.flatMap((s) => [...Object.values(s.rooms).map((r) => r.at), ...Object.values(s.holes ?? {})]);
  const file: SceneFile = {
    format: 'scene',
    formatVersion: 1,
    id: plan.id,
    name: plan.name,
    author: 'furnicrazy',
    size: [Math.max(...all.map(([x, , w]) => x + w)), Math.max(...all.map(([, y, , d]) => y + d))],
    storeys: plan.storeys.map(({ id, floor }) => ({ id, floor })),
    surfaces: [],
    walls: [],
    objects: [],
    stairs: [],
    zones: [],
    entrances: [],
    players: [2, 8],
  };
  /** Everything that furniture must not stand on at the start, by storey. */
  const taken = new Map<string, Area[]>(plan.storeys.map((s) => [s.id, []]));

  for (const { from, to, at, climb } of plan.stairs ?? []) {
    const [x, y, w, d] = at;
    const foot = {
      north: [x, y, w, d + FROM_WAYS],
      south: [x, y - FROM_WAYS, w, d + FROM_WAYS],
      west: [x, y, w + FROM_WAYS, d],
      east: [x - FROM_WAYS, y, w + FROM_WAYS, d],
    };
    const head = {
      north: [x, y - FROM_WAYS, w, d + FROM_WAYS],
      south: [x, y, w, d + FROM_WAYS],
      west: [x - FROM_WAYS, y, w + FROM_WAYS, d],
      east: [x, y, w + FROM_WAYS, d],
    };
    for (const s of plan.storeys) {
      if (from in s.rooms) taken.get(s.id)!.push(foot[climb] as Area);
      if (to in s.rooms) taken.get(s.id)!.push(head[climb] as Area);
    }
  }

  for (const storey of plan.storeys) {
    const { id: here, rooms } = storey;
    const busy = taken.get(here)!;
    for (const [id, room] of Object.entries(rooms)) file.surfaces.push({ id, storey: here, area: room.at, look: room.floor, tags: room.tags ?? [] });

    const runs = runsOf(linesOf(storey, (plan.stairs ?? []).filter((s) => s.from in rooms).map(headOf)));
    const open = (level: boolean, at: number, from: number, to: number, a: string, b: string | null, id: string) => {
      const run = runs.find(
        (r) =>
          r.level === level &&
          r.at === at &&
          r.parts.some((p) => pair(p.sides[0] ?? '', p.sides[1] ?? '') === pair(a, b ?? '') && p.from <= from && p.to >= to),
      );
      if (!run) return wrong(`no wall for the way between ${a} and ${b ?? 'outside'} at ${from}-${to}`);
      if (run.openings.some((o) => o.from < to && o.to > from)) return wrong(`two ways overlap between ${a} and ${b ?? 'outside'}`);
      run.openings.push({ id, from, to });
      return run;
    };
    const doors: { run: Run; from: number; to: number; id: string }[] = [];
    storey.ways.forEach(({ between: [a, b], at, wide = USUAL_WAY, door }, i) => {
      const [p, q] = [a, b].map((id) => rooms[id]?.at ?? storey.holes?.[id]);
      if (!p || !q) return wrong(`way between unknown rooms ${a} and ${b}`);
      const level = p[1] + p[3] === q[1] || q[1] + q[3] === p[1];
      if (!level && p[0] + p[2] !== q[0] && q[0] + q[2] !== p[0]) return wrong(`${a} and ${b} do not touch`);
      const line = level ? (p[1] + p[3] === q[1] ? q[1] : p[1]) : p[0] + p[2] === q[0] ? q[0] : p[0];
      const [from, to] = [at - wide / 2, at + wide / 2];
      const shared = level ? overlap(p[0], p[0] + p[2], q[0], q[0] + q[2]) : overlap(p[1], p[1] + p[3], q[1], q[1] + q[3]);
      if (from < shared[0] || to > shared[1]) return wrong(`the way between ${a} and ${b} reaches beyond their common wall (${shared.join('-')})`);
      const run = open(level, line, from, to, a, b, `way_${i}`);
      if (door && run) doors.push({ run, from, to, id: `door_${here}_${i}` });
      busy.push(level ? [from, line - FROM_WAYS, wide, FROM_WAYS * 2] : [line - FROM_WAYS, from, FROM_WAYS * 2, wide]);
    });
    const { front } = plan;
    if (front.room in rooms) {
      const [x, y, w, d] = rooms[front.room]!.at;
      const level = front.side === 'north' || front.side === 'south';
      const line = { north: y, south: y + d, west: x, east: x + w }[front.side];
      open(level, line, front.at - FRONT_DOOR / 2, front.at + FRONT_DOOR / 2, front.room, null, 'front');
      const inside = front.side === 'north' || front.side === 'west' ? 50 : -50;
      file.objects.push({ id: 'front_door', storey: here, object: 'house_door', at: level ? [front.at, line] : [line, front.at], turn: level ? 0 : 90 });
      file.entrances.push({ id: 'front', at: level ? [front.at, line + inside] : [line + inside, front.at], tags: ['adult'] });
      busy.push(level ? [front.at - 90, line - 150, 180, 300] : [line - 150, front.at - 90, 300, 180]);
    }

    let count = 0;
    for (const run of runs) {
      const openings = run.openings.toSorted((a, b) => a.from - b.from);
      // A wall may only have so many openings, so a long one is made of several.
      for (let first = 0, from = run.from; first === 0 || first < openings.length; first += MOST_OPENINGS) {
        const mine = openings.slice(first, first + MOST_OPENINGS);
        const next = openings[first + MOST_OPENINGS];
        const to = next ? (mine.at(-1)!.to + next.from) / 2 : run.to;
        file.walls.push({
          id: `wall_${here}_${++count}`,
          storey: here,
          path: run.level ? [[from, run.at], [to, run.at]] : [[run.at, from], [run.at, to]], // prettier-ignore
          thickness: run.thickness,
          height: run.height,
          look: run.look,
          openings: mine.map((o) => ({ id: o.id, segment: 0, from: o.from - from, to: o.to - from })),
        });
        from = to;
      }
    }
    for (const { run, from, to, id } of doors) {
      const long = to - from;
      const others = run.openings.filter((o) => o.from !== from);
      const before = from - Math.max(run.from, ...others.filter((o) => o.to <= from).map((o) => o.to));
      const after = Math.min(run.to, ...others.filter((o) => o.from >= to).map((o) => o.from)) - to;
      if (Math.max(before, after) < long - 20) wrong(`no wall beside ${id} for it to slide into`);
      const back = before >= after;
      const turn = run.level ? (back ? 0 : 180) : back ? 90 : 270;
      file.objects.push({
        id,
        storey: here,
        object: 'sliding_door',
        at: run.level ? [(from + to) / 2, run.at] : [run.at, (from + to) / 2],
        turn,
        size: [long, 6],
      });
    }

    const counts = new Map<string, number>();
    for (const thing of storey.things) {
      const room = rooms[thing.in];
      if (!room) {
        wrong(`${thing.is} in unknown room ${thing.in}`);
        continue;
      }
      const place = areaOf(thing, room.at);
      const n = (counts.get(thing.is) ?? 0) + 1;
      counts.set(thing.is, n);
      const id = `${thing.is}_${here}_${n}`;
      const [x, y, w, d] = footprint(place);
      const [rx, ry, rw, rd] = room.at;
      if (x < rx || y < ry || x + w > rx + rw || y + d > ry + rd) wrong(`${id} does not fit into ${thing.in}`);
      const hit = busy.find(([bx, by, bw, bd]) => x < bx + bw && x + w > bx && y < by + bd && y + d > by);
      if (hit) wrong(`${id} at ${x},${y} ${w}x${d} is in the way of something at ${hit.join()}`);
      file.objects.push({ id, storey: here, object: thing.is, at: place.at, turn: place.turn, size: place.size });
      busy.push([x - FROM_THINGS, y - FROM_THINGS, w + 2 * FROM_THINGS, d + 2 * FROM_THINGS]);
      if (!thing.steps) continue;
      const { side } = thing.steps;
      const { top } = objectRules[thing.is]!;
      const steps = Math.ceil(top / STEP);
      const upright = side === 'north' || side === 'south';
      const { along = (upright ? w : d) / 2, wide = USUAL_STEPS } = thing.steps;
      const deep = steps * TREAD;
      const from = Math.round((upright ? x : y) + along - wide / 2);
      const at: Record<Side, Area> = {
        north: [from, y - deep, wide, deep],
        south: [from, y + d, wide, deep],
        west: [x - deep, from, deep, wide],
        east: [x + w, from, deep, wide],
      };
      const [sx, sy, sw, sd] = at[side];
      if (sx < rx || sy < ry || sx + sw > rx + rw || sy + sd > ry + rd) wrong(`the steps up to ${id} do not fit into ${thing.in}`);
      const climb = { north: 'south', south: 'north', west: 'east', east: 'west' } as const;
      file.stairs.push({ id: `up_${id}`, area: at[side], climb: climb[side], from: thing.in, to: `${id}.top`, steps, look: 'steps' });
      busy.push(upright ? [sx, side === 'north' ? sy - FROM_WAYS : sy, sw, sd + FROM_WAYS] : [side === 'west' ? sx - FROM_WAYS : sx, sy, sw + FROM_WAYS, sd]);
      const inset = 3;
      const onTop: Area = [Math.ceil(x) + inset, Math.ceil(y) + inset, Math.floor(w) - 2 * inset, Math.floor(d) - 2 * inset];
      file.zones.push({ id: `z_${id}`, surface: `${id}.top`, area: onTop, max: Math.max(1, Math.round((w * d) / PER_PIECE / 2)) });
    }
  }

  (plan.stairs ?? []).forEach(({ from, to, at, climb, steps }, i) => {
    file.stairs.push({ id: `stairs_${i + 1}`, area: at, climb, from, to, steps, look: 'steps' });
  });

  // The largest one of every room, then as many of the others as a scene may have.
  const zones = plan.storeys.flatMap((storey) =>
    Object.entries(storey.rooms)
      .filter(([, room]) => !room.bare)
      .flatMap(([id, room]) => freeAreas(room.at, taken.get(storey.id)!).map((area, i) => ({ id, area, place: i, size: area[2] * area[3] }))),
  );
  const chosen = zones.toSorted((a, b) => Math.min(a.place, 1) - Math.min(b.place, 1) || b.size - a.size).slice(0, LIMITS.zones - file.zones.length);
  for (const { id, area, place, size } of zones.filter((z) => chosen.includes(z)))
    file.zones.push({ id: `z_${id}_${place + 1}`, surface: id, area, max: Math.max(1, Math.round(size / PER_PIECE)) });
  if (mistakes.length > 0) throw new Error([`${plan.id}:`, ...mistakes].join('\n  '));
  return file;
}
