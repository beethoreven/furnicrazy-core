import { fridge } from './furniture/fridge.ts';
import { pouf } from './furniture/pouf.ts';
import { sofa } from './furniture/sofa.ts';
import { vacuum } from './furniture/vacuum.ts';
import { washer } from './furniture/washer.ts';
import { adult } from './npc/adult.ts';
import { baby } from './npc/baby.ts';
import { cabinet_low } from './objects/cabinet_low.ts';
import { counter } from './objects/counter.ts';
import { house_door } from './objects/house_door.ts';
import { loft } from './objects/loft.ts';
import { shelf_tall } from './objects/shelf_tall.ts';
import { sliding_door } from './objects/sliding_door.ts';
import { tea_table } from './objects/tea_table.ts';
import { tv_board } from './objects/tv_board.ts';
import type { FixedObject, Furniture, Person } from './types.ts';

export const allFurniture: Furniture[] = [vacuum, sofa, fridge, pouf, washer];
export const allNpcs: Person[] = [baby, adult];
export const allObjects: FixedObject[] = [counter, shelf_tall, cabinet_low, tea_table, tv_board, sliding_door, house_door, loft];
export const objectRules = Object.fromEntries(allObjects.map((o) => [o.rules.id, o.rules]));

/** What players may pick and what decoys are made of. */
export const readyFurniture = () => allFurniture.filter((f) => f.ready).map((f) => f.id);
