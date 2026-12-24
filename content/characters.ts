import { fridge } from './furniture/fridge.ts';
import { pouf } from './furniture/pouf.ts';
import { robot_vacuum } from './furniture/robot_vacuum.ts';
import { sofa } from './furniture/sofa.ts';
import { vacuum } from './furniture/vacuum.ts';
import { washer } from './furniture/washer.ts';
import { adult } from './npc/adult.ts';
import { baby } from './npc/baby.ts';
import { breeds } from './npc/dogs.ts';
import { altar } from './objects/altar.ts';
import { bathtub } from './objects/bathtub.ts';
import { bed_double } from './objects/bed_double.ts';
import { bed_single } from './objects/bed_single.ts';
import { cabinet_low } from './objects/cabinet_low.ts';
import { car } from './objects/car.ts';
import { counter } from './objects/counter.ts';
import { desk } from './objects/desk.ts';
import { dining_table } from './objects/dining_table.ts';
import { fireplace } from './objects/fireplace.ts';
import { hedge } from './objects/hedge.ts';
import { hot_bath } from './objects/hot_bath.ts';
import { house_door } from './objects/house_door.ts';
import { island } from './objects/island.ts';
import { loft } from './objects/loft.ts';
import { old_stove } from './objects/old_stove.ts';
import { piano } from './objects/piano.ts';
import { pillar } from './objects/pillar.ts';
import { plant } from './objects/plant.ts';
import { platform } from './objects/platform.ts';
import { pond } from './objects/pond.ts';
import { rock } from './objects/rock.ts';
import { screen } from './objects/screen.ts';
import { shelf_tall } from './objects/shelf_tall.ts';
import { sliding_door } from './objects/sliding_door.ts';
import { stone_lantern } from './objects/stone_lantern.ts';
import { tea_table } from './objects/tea_table.ts';
import { toilet } from './objects/toilet.ts';
import { tree } from './objects/tree.ts';
import { tv_board } from './objects/tv_board.ts';
import { wardrobe } from './objects/wardrobe.ts';
import { washstand } from './objects/washstand.ts';
import { well } from './objects/well.ts';
import type { FixedObject, Furniture, Person } from './types.ts';

export const allFurniture: Furniture[] = [vacuum, sofa, fridge, pouf, washer, robot_vacuum];
export const allNpcs: Person[] = [baby, adult, ...breeds];
/** In the order an editor lists them: for every room, living rooms, kitchens, bedrooms, baths, outdoors. */
export const allObjects: FixedObject[] = [
  sliding_door,
  house_door,
  shelf_tall,
  cabinet_low,
  pillar,
  plant,
  screen,
  tea_table,
  tv_board,
  fireplace,
  piano,
  altar,
  platform,
  loft,
  counter,
  island,
  dining_table,
  old_stove,
  bed_double,
  bed_single,
  wardrobe,
  desk,
  bathtub,
  hot_bath,
  washstand,
  toilet,
  tree,
  hedge,
  pond,
  rock,
  well,
  stone_lantern,
  car,
];
export const objectRules = Object.fromEntries(allObjects.map((o) => [o.rules.id, o.rules]));

/** What players may pick and what decoys are made of. */
export const readyFurniture = () => allFurniture.filter((f) => f.ready).map((f) => f.id);
