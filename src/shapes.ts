import { clamp, length } from './math.ts';

/** One type for every outline: a circle is {0, 0, r}, a box is {hx, hy, 0}, anything between is a rounded box. */
export interface Footprint {
  hx: number;
  hy: number;
  r: number;
}
/** A footprint on the floor. `hx` lies along the facing (ux, uy). Metres; x right, y down the plan. */
export interface Placed extends Footprint {
  x: number;
  y: number;
  ux: number;
  uy: number;
}
export interface Contact {
  /** Unit vector that points from the second shape to the first. */
  nx: number;
  ny: number;
  depth: number;
}

export const outerRadius = (shape: Footprint) => length(shape.hx, shape.hy) + shape.r;

/** Half of how far a shape reaches along a direction. */
export const extent = (s: Placed, x: number, y: number) => s.hx * Math.abs(s.ux * x + s.uy * y) + s.hy * Math.abs(-s.uy * x + s.ux * y) + s.r;

/** Whether the upright box around a shape comes closer than `reach` to (x, y). Cheap, and never misses what is that close. */
export const isAround = (shape: Placed, x: number, y: number, reach: number) =>
  Math.abs(shape.x - x) < shape.hx * Math.abs(shape.ux) + shape.hy * Math.abs(shape.uy) + shape.r + reach &&
  Math.abs(shape.y - y) < shape.hx * Math.abs(shape.uy) + shape.hy * Math.abs(shape.ux) + shape.r + reach;

/** The point of the unrounded box that is nearest to (x, y). */
export function nearestInside(shape: Placed, x: number, y: number) {
  const dx = x - shape.x;
  const dy = y - shape.y;
  const along = clamp(dx * shape.ux + dy * shape.uy, -shape.hx, shape.hx);
  const across = clamp(-dx * shape.uy + dy * shape.ux, -shape.hy, shape.hy);
  return { x: shape.x + along * shape.ux - across * shape.uy, y: shape.y + along * shape.uy + across * shape.ux };
}

export function covers(shape: Placed, x: number, y: number) {
  const p = nearestInside(shape, x, y);
  return length(p.x - x, p.y - y) <= shape.r + 1e-9;
}

export function distanceTo(shape: Placed, x: number, y: number) {
  const p = nearestInside(shape, x, y);
  return Math.max(0, length(p.x - x, p.y - y) - shape.r);
}

/** How far two shapes overlap and which way separates them, or null. */
export function contact(a: Placed, b: Placed): Contact | null {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const round = a.r + b.r;
  let gap = -Infinity;
  let nx = 1;
  let ny = 0;
  // The two directions of the first box, then those of the second.
  for (let i = 0; i < 4; i++) {
    const { ux, uy } = i < 2 ? a : b;
    const ax = i % 2 === 0 ? ux : -uy;
    const ay = i % 2 === 0 ? uy : ux;
    const reachA = a.hx * Math.abs(a.ux * ax + a.uy * ay) + a.hy * Math.abs(-a.uy * ax + a.ux * ay);
    const reachB = b.hx * Math.abs(b.ux * ax + b.uy * ay) + b.hy * Math.abs(-b.uy * ax + b.ux * ay);
    const offset = dx * ax + dy * ay;
    const between = Math.abs(offset) - reachA - reachB;
    if (between >= round) return null;
    if (between > gap) {
      gap = between;
      const sign = offset < 0 ? -1 : 1;
      nx = ax * sign;
      ny = ay * sign;
    }
  }
  if (gap <= 0) return { nx, ny, depth: round - gap };

  // The unrounded boxes are apart, so the closest pair includes a corner of one of them.
  let nearest = Infinity;
  for (const [corners, other, sign] of [
    [a, b, 1],
    [b, a, -1],
  ] as const) {
    for (const [sx, sy] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ] as const) {
      const cx = corners.x + sx * corners.hx * corners.ux - sy * corners.hy * corners.uy;
      const cy = corners.y + sx * corners.hx * corners.uy + sy * corners.hy * corners.ux;
      const p = nearestInside(other, cx, cy);
      const d = length(cx - p.x, cy - p.y);
      if (d < nearest) {
        nearest = d;
        nx = (sign * (cx - p.x)) / (d || 1);
        ny = (sign * (cy - p.y)) / (d || 1);
      }
    }
  }
  return nearest < round ? { nx, ny, depth: round - nearest } : null;
}

const corners = (s: Placed): [number, number][] =>
  (
    [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ] as const
  ).map(([a, b]) => {
    const along = a * (s.hx + s.r);
    const across = b * (s.hy + s.r);
    return [s.x + along * s.ux - across * s.uy, s.y + along * s.uy + across * s.ux];
  });

/** The middle of where two touching shapes meet. */
export function meetingPoint(a: Placed, b: Placed): [number, number] {
  const near = 0.01;
  const inside = [...corners(a).filter(([x, y]) => distanceTo(b, x, y) < near), ...corners(b).filter(([x, y]) => distanceTo(a, x, y) < near)];
  if (inside.length === 0) {
    const p = nearestInside(b, a.x, a.y);
    return [p.x, p.y];
  }
  return [inside.reduce((sum, p) => sum + p[0], 0) / inside.length, inside.reduce((sum, p) => sum + p[1], 0) / inside.length];
}
