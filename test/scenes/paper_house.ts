import type { SceneFile } from '../../src/scene/format.ts';

const storey = 'ground';
const paper = { storey, thickness: 10, height: 240, look: 'plaster' };

/** Three rooms in a row that open onto a long passage. Every way through is a sliding door. */
export const paperHouse: SceneFile = {
  format: 'scene',
  formatVersion: 1,
  id: 'paper_house',
  name: '日式長屋',
  author: 'furnicrazy',
  size: [1500, 1000],
  storeys: [{ id: storey, floor: 0 }],
  surfaces: [
    { id: 'west', storey, area: [0, 0, 500, 620], look: 'tatami', tags: ['japanese'] },
    { id: 'middle', storey, area: [500, 0, 500, 620], look: 'tatami', tags: ['japanese'] },
    { id: 'east', storey, area: [1000, 0, 500, 620], look: 'tatami', tags: ['japanese'] },
    { id: 'passage', storey, area: [0, 620, 1500, 380], look: 'plank', tags: ['hall'] },
  ],
  walls: [
    { ...paper, id: 'outer', thickness: 14, path: [[0, 0], [1500, 0], [1500, 1000], [0, 1000], [0, 0]], openings: [{ id: 'front', segment: 1, from: 760, to: 860 }] }, // prettier-ignore
    {
      ...paper,
      id: 'first',
      path: [
        [500, 0],
        [500, 620],
      ],
      openings: [{ id: 'door', segment: 0, from: 60, to: 300 }],
    },
    {
      ...paper,
      id: 'second',
      path: [
        [1000, 0],
        [1000, 620],
      ],
      openings: [{ id: 'door', segment: 0, from: 320, to: 560 }],
    },
    {
      ...paper,
      id: 'long',
      path: [[0, 620], [1500, 620]], // prettier-ignore
      openings: [
        { id: 'west', segment: 0, from: 240, to: 480 },
        { id: 'middle', segment: 0, from: 520, to: 760 },
        { id: 'east', segment: 0, from: 1240, to: 1480 },
      ],
    },
  ],
  objects: [
    { id: 'door_first', storey, object: 'sliding_door', at: [500, 180], turn: 270, size: [240, 6] },
    { id: 'door_second', storey, object: 'sliding_door', at: [1000, 440], turn: 90, size: [240, 6] },
    { id: 'door_west', storey, object: 'sliding_door', at: [360, 620], turn: 0, size: [240, 6] },
    { id: 'door_middle', storey, object: 'sliding_door', at: [640, 620], turn: 180, size: [240, 6] },
    { id: 'door_east', storey, object: 'sliding_door', at: [1360, 620], turn: 0, size: [240, 6] },
    { id: 'front_door', storey, object: 'house_door', at: [1500, 810], turn: 90 },
    { id: 'cabinet_west', storey, object: 'cabinet_low', at: [90, 28], turn: 0 },
    { id: 'table_middle', storey, object: 'tea_table', at: [750, 320], turn: 0 },
    { id: 'shelf_middle', storey, object: 'shelf_tall', at: [750, 28], turn: 0 },
    { id: 'cabinet_east', storey, object: 'cabinet_low', at: [1472, 200], turn: 90 },
    { id: 'shelf_east', storey, object: 'shelf_tall', at: [1240, 28], turn: 0 },
    { id: 'counter_1', storey, object: 'counter', at: [180, 962], turn: 0, size: [320, 60] },
    { id: 'tv_1', storey, object: 'tv_board', at: [900, 972], turn: 0 },
  ],
  stairs: [{ id: 'steps_1', area: [250, 832, 80, 100], climb: 'south', from: 'passage', to: 'counter_1.top', steps: 4, look: 'steps' }],
  zones: [
    { id: 'z_west', surface: 'west', area: [20, 60, 460, 540], max: 10 },
    { id: 'z_middle_top', surface: 'middle', area: [520, 60, 460, 215], max: 6 },
    { id: 'z_middle_low', surface: 'middle', area: [520, 370, 460, 230], max: 6 },
    { id: 'z_east', surface: 'east', area: [1020, 60, 420, 540], max: 10 },
    { id: 'z_counter', surface: 'counter_1.top', area: [22, 934, 210, 56], max: 2 },
    { id: 'z_passage', surface: 'passage', area: [350, 640, 1100, 300], max: 14 },
  ],
  entrances: [{ id: 'front', at: [1450, 810], tags: ['adult'] }],
  players: [2, 8],
};
