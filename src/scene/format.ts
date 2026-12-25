import { z } from 'zod';

/** Scene files may come from players, so everything is bounded and unknown fields are refused. Lengths are whole centimetres. */
export const LIMITS = { bytes: 131_072, size: 4000, height: 600, surfaces: 64, walls: 128, objects: 300, stairs: 32, zones: 64 };
/**
 * Of how many parts a house may consist: every piece of wall between two corners or openings, every step, thing and floor;
 * and how many of them may reach into the same two by two metres. Whoever walks there is compared with all of them, many
 * times a second. The houses of the game have up to 219 and 20.
 */
export const MOST_PARTS = { inAll: 600, together: 50 };

const between = (low: number, high: number) => z.number().int().min(low).max(high);
const id = z.string().regex(/^[a-z][a-z0-9_]{0,31}$/);
const surfaceRef = z.string().regex(/^[a-z][a-z0-9_]{0,31}(\.top)?$/);
const along = between(0, LIMITS.size);
const height = between(0, LIMITS.height);
const point = z.tuple([along, along]);
const extent = between(4, LIMITS.size);
const rect = z.tuple([along, along, extent, extent]);
const tags = z.array(id).max(8).default([]);

export const sceneSchema = z.strictObject({
  format: z.literal('scene'),
  formatVersion: z.literal(1),
  id,
  name: z.string().min(1).max(40),
  author: z.string().max(40),
  size: z.tuple([between(200, LIMITS.size), between(200, LIMITS.size)]),
  /** Floors of the building, lowest first. */
  storeys: z
    .array(z.strictObject({ id, floor: height }))
    .min(1)
    .max(3),
  surfaces: z
    .array(z.strictObject({ id, storey: id, area: rect, look: id, tags }))
    .min(1)
    .max(LIMITS.surfaces),
  walls: z
    .array(
      z.strictObject({
        id,
        storey: id,
        path: z.array(point).min(2).max(32),
        thickness: between(4, 40),
        height,
        look: id,
        openings: z
          .array(z.strictObject({ id, segment: between(0, 30), from: along, to: along }))
          .max(8)
          .default([]),
      }),
    )
    .max(LIMITS.walls),
  objects: z
    .array(
      z.strictObject({
        id,
        storey: id,
        object: id,
        at: point,
        turn: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
        size: z.tuple([extent, extent]).optional(),
      }),
    )
    .max(LIMITS.objects),
  stairs: z
    .array(
      z.strictObject({
        id,
        area: rect,
        climb: z.enum(['north', 'east', 'south', 'west']),
        from: surfaceRef,
        to: surfaceRef,
        steps: between(1, 40),
        look: id,
      }),
    )
    .max(LIMITS.stairs),
  /** Where furniture may stand when a match begins. */
  zones: z
    .array(z.strictObject({ id, surface: surfaceRef, area: rect, max: between(1, 50), tags }))
    .min(1)
    .max(LIMITS.zones),
  entrances: z.array(z.strictObject({ id, at: point, tags })).max(8),
  players: z.tuple([between(2, 8), between(2, 8)]),
});
export type SceneFile = z.input<typeof sceneSchema>;
export type SceneData = z.output<typeof sceneSchema>;

/** A fixed thing a house can contain. Trusted content, unlike scene files. */
export interface SceneObject {
  id: string;
  /** Along and across, centimetres. */
  size: [number, number];
  /** Lengths a scene may give it instead. */
  lengths?: [least: number, most: number];
  top: number;
  stand: boolean;
  blocksMove: boolean;
  /** Slides along its own length into the wall. `action` is what slides it. */
  slides?: { action: string; leaves: number };
  look: string;
}
