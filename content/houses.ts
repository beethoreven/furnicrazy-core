import type { SceneFile } from '../src/scene/format.ts';
import { demoHouse } from './scenes/demo_house.ts';
import { paperHouse } from './scenes/paper_house.ts';
import { twoStoreys } from './scenes/two_storeys.ts';

export const allHouses: SceneFile[] = [demoHouse, paperHouse, twoStoreys];
export const houseById = (id: string) => allHouses.find((h) => h.id === id) ?? allHouses[0]!;
export { demoHouse };
