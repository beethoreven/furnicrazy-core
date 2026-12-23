import type { SceneFile } from '../../src/scene/format.ts';

const wall = { thickness: 10, height: 240, look: 'plaster' };
const ground = 'ground';
const upper = 'upper';
const around: [number, number][] = [[0, 0], [1200, 0], [1200, 900], [0, 900], [0, 0]]; // prettier-ignore

/** A house with an upstairs. The floor above has a hole over the stairs, which anybody may fall through. */
export const twoStoreys: SceneFile = {
  format: 'scene',
  formatVersion: 1,
  id: 'two_storeys',
  name: '兩層樓的家',
  author: 'furnicrazy',
  size: [1200, 900],
  storeys: [
    { id: ground, floor: 0 },
    { id: upper, floor: 260 },
  ],
  surfaces: [
    { id: 'living', storey: ground, area: [0, 0, 760, 900], look: 'plank', tags: ['living'] },
    { id: 'kitchen', storey: ground, area: [760, 0, 440, 900], look: 'tile', tags: ['kitchen'] },
    { id: 'landing_west', storey: upper, area: [0, 0, 330, 900], look: 'plank', tags: ['bedroom'] },
    { id: 'landing_south', storey: upper, area: [330, 215, 440, 685], look: 'plank', tags: ['bedroom'] },
    { id: 'landing_middle', storey: upper, area: [675, 0, 95, 215], look: 'plank', tags: ['hall'] },
    { id: 'tatami', storey: upper, area: [770, 0, 430, 900], look: 'tatami', tags: ['japanese'] },
  ],
  walls: [
    { ...wall, id: 'outer', storey: ground, thickness: 14, path: around, openings: [{ id: 'front', segment: 2, from: 900, to: 1000 }] },
    { ...wall, id: 'between', storey: ground, path: [[760, 0], [760, 900]], openings: [{ id: 'passage', segment: 0, from: 420, to: 680 }] }, // prettier-ignore
    { ...wall, id: 'outer_up', storey: upper, thickness: 14, path: around },
    { ...wall, id: 'between_up', storey: upper, path: [[770, 0], [770, 900]], openings: [{ id: 'door', segment: 0, from: 300, to: 540 }, { id: 'passage', segment: 0, from: 5, to: 210 }] }, // prettier-ignore
    { ...wall, id: 'bedroom_up', storey: upper, path: [[0, 480], [420, 480]], openings: [{ id: 'passage', segment: 0, from: 40, to: 270 }] }, // prettier-ignore
  ],
  objects: [
    { id: 'front_door', storey: ground, object: 'house_door', at: [250, 900], turn: 0 },
    { id: 'tv_1', storey: ground, object: 'tv_board', at: [28, 600], turn: 90 },
    { id: 'table_1', storey: ground, object: 'tea_table', at: [250, 600], turn: 90 },
    { id: 'shelf_1', storey: ground, object: 'shelf_tall', at: [735, 800], turn: 90 },
    { id: 'counter_1', storey: ground, object: 'counter', at: [980, 38], turn: 0, size: [320, 60] },
    { id: 'cabinet_1', storey: ground, object: 'cabinet_low', at: [1172, 700], turn: 90 },
    { id: 'door_up', storey: upper, object: 'sliding_door', at: [770, 420], turn: 270, size: [240, 6] },
    { id: 'shelf_2', storey: upper, object: 'shelf_tall', at: [28, 200], turn: 90 },
    { id: 'cabinet_2', storey: upper, object: 'cabinet_low', at: [28, 760], turn: 90 },
    { id: 'table_2', storey: upper, object: 'tea_table', at: [1000, 600], turn: 0 },
    { id: 'cabinet_3', storey: upper, object: 'cabinet_low', at: [1172, 260], turn: 90 },
  ],
  stairs: [
    { id: 'steps_up', area: [400, 8, 275, 200], climb: 'east', from: 'living', to: 'landing_middle', steps: 11, look: 'steps' },
    { id: 'steps_1', area: [1060, 68, 80, 100], climb: 'north', from: 'kitchen', to: 'counter_1.top', steps: 4, look: 'steps' },
  ],
  zones: [
    { id: 'z_living_west', surface: 'living', area: [20, 20, 250, 440], max: 5 },
    { id: 'z_living_south', surface: 'living', area: [330, 330, 370, 550], max: 9 },
    { id: 'z_kitchen', surface: 'kitchen', area: [780, 200, 360, 680], max: 9 },
    { id: 'z_counter', surface: 'counter_1.top', area: [822, 10, 220, 56], max: 2 },
    { id: 'z_bed_north', surface: 'landing_west', area: [60, 20, 260, 440], max: 5 },
    { id: 'z_bed_south', surface: 'landing_west', area: [60, 500, 260, 380], max: 4 },
    { id: 'z_up_middle', surface: 'landing_south', area: [440, 330, 310, 550], max: 7 },
    { id: 'z_tatami_north', surface: 'tatami', area: [790, 20, 350, 480], max: 6 },
    { id: 'z_tatami_south', surface: 'tatami', area: [790, 660, 350, 220], max: 4 },
  ],
  entrances: [{ id: 'front', at: [250, 850], tags: ['adult'] }],
  players: [2, 8],
};
