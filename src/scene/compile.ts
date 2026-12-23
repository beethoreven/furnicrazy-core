import type { Mover, Solid } from '../model.ts';
import { ContentError } from '../rules.ts';
import { LIMITS, sceneSchema, type SceneData, type SceneObject } from './format.ts';

/** x0, y0, x1, y1 in metres. */
export type Rect = [number, number, number, number];
export interface Surface {
  id: string;
  area: Rect;
  top: number;
  look: string;
  tags: string[];
}
export interface Zone {
  id: string;
  surface: string;
  area: Rect;
  top: number;
  max: number;
  tags: string[];
}
/** What the rules and the drawing both read, so they cannot disagree about where anything is. */
export interface Scene {
  id: string;
  name: string;
  size: [number, number];
  surfaces: Surface[];
  solids: Solid[];
  movers: Mover[];
  zones: Zone[];
  /** Kept free of furniture at the start: the foot of every stair and both sides of every sliding door. */
  clear: Rect[];
  entrances: { id: string; x: number; y: number; tags: string[] }[];
  /** Solid id -> look. */
  looks: Record<string, string>;
}

/** The highest step a stair may have, metres. Furniture that steps lower than this cannot use every stair. */
export const HIGHEST_STEP = 0.25;
const CLEARANCE_AT_STAIRS = 1.1;
const CLEARANCE_AT_DOORS = 0.7;

const toRect = ([x, y, w, d]: readonly [number, number, number, number]): Rect => [x / 100, y / 100, (x + w) / 100, (y + d) / 100];
const within = (a: Rect, b: Rect) => a[0] >= b[0] - 1e-9 && a[1] >= b[1] - 1e-9 && a[2] <= b[2] + 1e-9 && a[3] <= b[3] + 1e-9;
const overlapping = (a: Rect, b: Rect) => a[0] < b[2] - 1e-9 && a[2] > b[0] + 1e-9 && a[1] < b[3] - 1e-9 && a[3] > b[1] + 1e-9;
export const rectOf = (s: Solid): Rect => [s.x - s.hx, s.y - s.hy, s.x + s.hx, s.y + s.hy];

function block(id: string, r: Rect, bottom: number, top: number, more: Partial<Solid> = {}): Solid {
  return {
    id,
    x: (r[0] + r[2]) / 2,
    y: (r[1] + r[3]) / 2,
    ux: 1,
    uy: 0,
    hx: (r[2] - r[0]) / 2,
    hy: (r[3] - r[1]) / 2,
    r: 0,
    bottom,
    top,
    stand: false,
    blocksMove: true,
    blocksSight: true,
    ...more,
  };
}

/** Reads an untrusted scene file. Throws ContentError with every problem found. */
export function loadScene(text: string, objects: Record<string, SceneObject>): Scene {
  if (text.length > LIMITS.bytes) throw new ContentError([`the file is larger than ${LIMITS.bytes / 1024} KiB`]);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new ContentError(['the file is not valid JSON']);
  }
  const parsed = sceneSchema.safeParse(json);
  if (!parsed.success) throw new ContentError(parsed.error.issues.map((i) => `${i.path.join('.') || 'file'}: ${i.message}`));
  return compileScene(parsed.data, objects);
}

export function compileScene(data: SceneData, objects: Record<string, SceneObject>): Scene {
  const issues: string[] = [];
  const base = data.storeys[0]!.floor / 100;
  const house: Rect = [0, 0, data.size[0] / 100, data.size[1] / 100];
  const scene: Scene = {
    id: data.id,
    name: data.name,
    size: [house[2], house[3]],
    surfaces: [],
    solids: [],
    movers: [],
    zones: [],
    clear: [],
    entrances: [],
    looks: {},
  };
  const add = (solid: Solid, look: string) => {
    scene.solids.push(solid);
    scene.looks[solid.id] = look;
  };
  checkIds(data, issues);

  for (const s of data.surfaces) {
    const area = toRect(s.area);
    if (!within(area, house)) issues.push(`surfaces.${s.id}: reaches outside the house`);
    scene.surfaces.push({ id: s.id, area, top: base, look: s.look, tags: s.tags });
    add(block(s.id, area, base - 0.2, base, { stand: true, blocksSight: false }), s.look);
  }
  for (const wall of data.walls) addWall(wall, base, add, issues);
  for (const placed of data.objects) addObject(scene, placed, objects, base, house, add, issues);
  for (const stair of data.stairs) addStair(scene, stair, add, issues);
  for (const zone of data.zones) {
    const surface = scene.surfaces.find((s) => s.id === zone.surface);
    const area = toRect(zone.area);
    if (!surface || !within(area, surface.area)) {
      issues.push(`zones.${zone.id}: must lie on surface "${zone.surface}"`);
      continue;
    }
    const inTheWay = scene.solids.find(
      (s) => s.top > surface.top + 1e-9 && s.bottom < surface.top + 1 && overlapping(area, rectOf(s)) && !data.stairs.some((k) => s.id.startsWith(`${k.id}.`)),
    );
    if (inTheWay) issues.push(`zones.${zone.id}: overlaps "${inTheWay.id}"`);
    scene.zones.push({ id: zone.id, surface: zone.surface, area, top: surface.top, max: zone.max, tags: zone.tags });
  }
  for (const e of data.entrances) scene.entrances.push({ id: e.id, x: e.at[0] / 100, y: e.at[1] / 100, tags: e.tags });
  if (issues.length > 0) throw new ContentError(issues);
  return scene;
}

function checkIds(data: SceneData, issues: string[]) {
  const seen = new Set<string>();
  const storeys = new Set(data.storeys.map((s) => s.id));
  for (const list of ['surfaces', 'walls', 'objects', 'stairs', 'zones'] as const) {
    for (const item of data[list]) {
      if (seen.has(item.id)) issues.push(`${list}.${item.id}: this id is already used`);
      seen.add(item.id);
      if ('storey' in item && !storeys.has(item.storey)) issues.push(`${list}.${item.id}: unknown storey "${item.storey}"`);
    }
  }
}

function addWall(wall: SceneData['walls'][number], base: number, add: (s: Solid, look: string) => void, issues: string[]) {
  const half = wall.thickness / 2;
  for (let i = 0; i < wall.path.length - 1; i++) {
    const [ax, ay] = wall.path[i]!;
    const [bx, by] = wall.path[i + 1]!;
    if (ax !== bx && ay !== by) {
      issues.push(`walls.${wall.id}: part ${i} is neither horizontal nor vertical`);
      continue;
    }
    const dx = Math.sign(bx - ax);
    const dy = Math.sign(by - ay);
    const end = Math.abs(bx - ax) + Math.abs(by - ay) + half;
    const openings = wall.openings.filter((o) => o.segment === i).sort((p, q) => p.from - q.from);
    let at = -half;
    let piece = 0;
    for (const o of [...openings, { id: 'end', from: end, to: end }]) {
      if (o.to < o.from || o.to > end || o.from < at) issues.push(`walls.${wall.id}.${o.id}: outside the wall or overlapping another opening`);
      if (o.from > at) {
        const xs = [ax + dx * at, ax + dx * o.from].sort((p, q) => p - q);
        const ys = [ay + dy * at, ay + dy * o.from].sort((p, q) => p - q);
        const [ex, ey] = dx === 0 ? [half, 0] : [0, half];
        const r: Rect = [(xs[0]! - ex) / 100, (ys[0]! - ey) / 100, (xs[1]! + ex) / 100, (ys[1]! + ey) / 100];
        add(block(`${wall.id}.${i}.${piece++}`, r, base, base + wall.height / 100), wall.look);
      }
      at = o.to;
    }
  }
}

function addObject(
  scene: Scene,
  placed: SceneData['objects'][number],
  objects: Record<string, SceneObject>,
  base: number,
  house: Rect,
  add: (s: Solid, look: string) => void,
  issues: string[],
) {
  const def = Object.hasOwn(objects, placed.object) ? objects[placed.object]! : null;
  if (!def) return void issues.push(`objects.${placed.id}: unknown object "${placed.object}"`);
  const [long, deep] = placed.size ?? def.size;
  const lengthAllowed = long === def.size[0] || (def.lengths && long >= def.lengths[0] && long <= def.lengths[1]);
  if (!lengthAllowed || deep !== def.size[1]) return void issues.push(`objects.${placed.id}: "${placed.object}" cannot have this size`);
  const upright = placed.turn % 180 !== 0;
  const [w, d] = upright ? [deep, long] : [long, deep];
  const [x, y] = placed.at;
  const area: Rect = [(x - w / 2) / 100, (y - d / 2) / 100, (x + w / 2) / 100, (y + d / 2) / 100];
  if (!within(area, [house[0] - 0.2, house[1] - 0.2, house[2] + 0.2, house[3] + 0.2])) issues.push(`objects.${placed.id}: reaches outside the house`);
  const top = base + def.top / 100;
  add(block(placed.id, area, base, top, { stand: def.stand, blocksMove: def.blocksMove }), def.look);
  if (def.stand) scene.surfaces.push({ id: `${placed.id}.top`, area, top, look: def.look, tags: [] });
  if (!def.slides) return;

  const travel = (long - def.slides.leaves) / 100;
  const sign = placed.turn < 180 ? -1 : 1;
  scene.movers.push({
    id: placed.id,
    homeX: x / 100,
    homeY: y / 100,
    travelX: upright ? 0 : sign * travel,
    travelY: upright ? sign * travel : 0,
    open: 0,
    opening: true,
    action: def.slides.action,
  });
  scene.clear.push(
    upright
      ? [area[0] - CLEARANCE_AT_DOORS, area[1], area[2] + CLEARANCE_AT_DOORS, area[3]]
      : [area[0], area[1] - CLEARANCE_AT_DOORS, area[2], area[3] + CLEARANCE_AT_DOORS],
  );
}

/** A stair is a row of low blocks, each no more than one step above the last. The rules know nothing else about stairs. */
function addStair(scene: Scene, stair: SceneData['stairs'][number], add: (s: Solid, look: string) => void, issues: string[]) {
  const from = scene.surfaces.find((s) => s.id === stair.from);
  const to = scene.surfaces.find((s) => s.id === stair.to);
  if (!from || !to) return void issues.push(`stairs.${stair.id}: unknown surface`);
  const rise = (to.top - from.top) / stair.steps;
  if (rise <= 0) return void issues.push(`stairs.${stair.id}: "to" must be higher than "from"`);
  if (rise > HIGHEST_STEP + 1e-9) issues.push(`stairs.${stair.id}: each step is ${Math.round(rise * 100)} cm high, at most ${HIGHEST_STEP * 100} is allowed`);
  const [x0, y0, x1, y1] = toRect(stair.area);
  if (!within([x0, y0, x1, y1], from.area)) issues.push(`stairs.${stair.id}: must lie on "${stair.from}"`);
  const vertical = stair.climb === 'north' || stair.climb === 'south';
  const forward = stair.climb === 'east' || stair.climb === 'south';
  const tread = (vertical ? y1 - y0 : x1 - x0) / stair.steps;
  for (let i = 0; i < stair.steps; i++) {
    const start = (forward ? i : stair.steps - 1 - i) * tread;
    const r: Rect = vertical ? [x0, y0 + start, x1, y0 + start + tread] : [x0 + start, y0, x0 + start + tread, y1];
    add(block(`${stair.id}.${i}`, r, from.top, from.top + rise * (i + 1), { stand: true }), stair.look);
  }
  const high: Rect = vertical ? [x0, forward ? y1 : y0, x1, forward ? y1 : y0] : [forward ? x1 : x0, y0, forward ? x1 : x0, y1];
  if (!within(high, to.area)) issues.push(`stairs.${stair.id}: the top step does not meet "${stair.to}"`);
  const c = CLEARANCE_AT_STAIRS;
  scene.clear.push(vertical ? (forward ? [x0, y0 - c, x1, y0] : [x0, y1, x1, y1 + c]) : forward ? [x0 - c, y0, x0, y1] : [x1, y0, x1 + c, y1]);
}
