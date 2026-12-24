import { build, type Area, type Room, type Thing, type Way } from './plan.ts';

type Rooms = [id: string, x: number, wide: number][];
/** Guest rooms side by side, which all look alike. */
const row = (rooms: Rooms, y: number, deep: number): Record<string, Room> =>
  Object.fromEntries(rooms.map(([id, x, wide]) => [id, { at: [x, y, wide, deep] satisfies Area, floor: 'tatami', tags: ['bedroom'] }]));
const doors = (rooms: Rooms, passage: string): Way[] => rooms.map(([id, x, wide]) => ({ between: [id, passage], at: x + wide / 2 }));
const furnish = (rooms: Rooms, back: 'north' | 'south'): Thing[] =>
  rooms.flatMap(([id, , wide]): Thing[] => [
    { is: 'cabinet_low', in: id, by: [back, 90] },
    { is: 'tea_table', in: id, mid: [wide - 90, back === 'north' ? 80 : 320] },
  ]);

const north: Rooms = [['north_1', 2100, 460], ['north_2', 2560, 460], ['north_3', 3020, 460]]; // prettier-ignore
const south: Rooms = [['south_1', 2100, 460], ['south_2', 2560, 460], ['south_3', 3020, 460], ['south_4', 3480, 480]]; // prettier-ignore
const upperNorth: Rooms = [['upper_north_1', 1800, 440], ['upper_north_2', 2240, 440], ['upper_north_3', 2680, 440], ['upper_north_4', 3120, 440]]; // prettier-ignore
const upperSouth: Rooms = [['upper_south_1', 1800, 430], ['upper_south_2', 2230, 430], ['upper_south_3', 2660, 430], ['upper_south_4', 3090, 430], ['upper_south_5', 3520, 440]]; // prettier-ignore
const rail = { height: 90, look: 'rail' };

/**
 * An inn on a street in a small Taiwanese town. Behind the house of the owners lie many guest rooms that all look alike,
 * along passages that make two rounds on each storey. Rooms lie as in the Jabin Hotel in Guanshan.
 */
export const streetInn = build({
  id: 'street_inn',
  name: '街邊老旅社',
  front: { room: 'lobby', side: 'west', at: 1100 },
  storeys: [
    {
      id: 'ground',
      floor: 0,
      walls: { outer: 'green_wall', inner: 'plaster' },
      rooms: {
        worship: { at: [0, 0, 640, 640], floor: 'red_brick', tags: ['hall'] },
        owner_1: { at: [640, 0, 540, 640], floor: 'plank', tags: ['bedroom'] },
        owner_2: { at: [1180, 0, 620, 640], floor: 'plank', tags: ['living'] },
        lobby: { at: [0, 640, 460, 1000], floor: 'marble', tags: ['hall'] },
        front_passage: { at: [460, 640, 1340, 260], floor: 'marble', bare: true },
        suite_1: { at: [460, 900, 440, 740], floor: 'carpet_blue', tags: ['bedroom'] },
        suite_2: { at: [900, 900, 440, 740], floor: 'carpet_blue', tags: ['bedroom'] },
        suite_3: { at: [1340, 900, 460, 740], floor: 'carpet_blue', tags: ['bedroom'] },
        cross_passage: { at: [1800, 0, 300, 1640], floor: 'stone', bare: true, outdoors: true },
        ...row(north, 0, 400),
        washroom: { at: [3480, 0, 480, 400], floor: 'bath_tile', tags: ['bath'] },
        passage_north: { at: [2100, 400, 1860, 240], floor: 'plank_dark', bare: true },
        middle_1: { at: [2100, 640, 360, 360], floor: 'tatami', tags: ['bedroom'] },
        stair_hall: { at: [2460, 640, 640, 360], floor: 'plank_dark', bare: true },
        middle_2: { at: [3100, 640, 400, 360], floor: 'tatami', tags: ['bedroom'] },
        back_hall: { at: [3500, 640, 460, 360], floor: 'plank_dark', bare: true },
        passage_south: { at: [2100, 1000, 1860, 240], floor: 'plank_dark', bare: true },
        ...row(south, 1240, 400),
      },
      ways: [
        { between: ['lobby', 'worship'], at: 230 },
        { between: ['lobby', 'suite_1'], at: 1400 },
        { between: ['worship', 'owner_1'], at: 330 },
        { between: ['owner_1', 'owner_2'], at: 330 },
        { between: ['owner_1', 'front_passage'], at: 910 },
        { between: ['owner_2', 'front_passage'], at: 1490 },
        { between: ['owner_2', 'cross_passage'], at: 330 },
        { between: ['suite_1', 'front_passage'], at: 680 },
        { between: ['suite_2', 'front_passage'], at: 1120 },
        { between: ['suite_3', 'front_passage'], at: 1570 },
        { between: ['suite_2', 'suite_3'], at: 1400 },
        { between: ['suite_3', 'cross_passage'], at: 1250 },
        { between: ['cross_passage', 'passage_north'], at: 520, wide: 220 },
        { between: ['cross_passage', 'passage_south'], at: 1120, wide: 220 },
        { between: ['cross_passage', 'north_1'], at: 200 },
        { between: ['cross_passage', 'south_1'], at: 1440 },
        ...doors(north, 'passage_north'),
        { between: ['washroom', 'passage_north'], at: 3720 },
        { between: ['north_2', 'north_3'], at: 265 },
        { between: ['middle_1', 'passage_south'], at: 2280 },
        { between: ['middle_2', 'passage_north'], at: 3300 },
        ...doors(south, 'passage_south'),
        { between: ['south_1', 'south_2'], at: 1375 },
        { between: ['south_3', 'south_4'], at: 1375 },
      ],
      borders: [
        { between: ['lobby', 'front_passage'] },
        { between: ['front_passage', 'cross_passage'] },
        { between: ['stair_hall', 'passage_north'] },
        { between: ['stair_hall', 'passage_south'] },
        { between: ['back_hall', 'passage_north'] },
        { between: ['back_hall', 'passage_south'] },
      ],
      things: [
        { is: 'altar', in: 'worship', by: ['north', 320] },
        { is: 'tea_table', in: 'worship', mid: [220, 330] },
        { is: 'bed_double', in: 'owner_1', by: ['north', 270] },
        { is: 'cabinet_low', in: 'owner_1', by: ['south', 470] },
        { is: 'tv_board', in: 'owner_2', by: ['north', 310] },
        { is: 'tea_table', in: 'owner_2', mid: [310, 280] },
        { is: 'counter', in: 'lobby', mid: [240, 250], long: 200 },
        { is: 'plant', in: 'lobby', by: ['south', 60] },
        { is: 'cabinet_low', in: 'lobby', by: ['south', 330] },
        { is: 'bed_double', in: 'suite_1', by: ['south', 330] },
        { is: 'bed_double', in: 'suite_2', by: ['south', 110] },
        { is: 'washstand', in: 'suite_2', by: ['west', 330], long: 120 },
        { is: 'bed_double', in: 'suite_3', by: ['south', 330] },
        ...furnish(north, 'north'),
        { is: 'washstand', in: 'washroom', by: ['north', 200], long: 260 },
        { is: 'toilet', in: 'washroom', by: ['north', 420] },
        { is: 'cabinet_low', in: 'middle_1', by: ['north', 180] },
        { is: 'cabinet_low', in: 'middle_2', by: ['south', 200] },
        ...furnish(south, 'south'),
      ],
    },
    {
      id: 'upper',
      floor: 260,
      walls: { outer: 'green_wall', inner: 'plaster' },
      rooms: {
        ...row(upperNorth, 0, 400),
        upper_washroom: { at: [3560, 0, 400, 400], floor: 'bath_tile', tags: ['bath'] },
        upper_passage_north: { at: [1800, 400, 2160, 240], floor: 'plank', bare: true },
        front_hall: { at: [1800, 640, 260, 360], floor: 'plank', bare: true },
        upper_middle_1: { at: [2060, 640, 400, 360], floor: 'tatami', tags: ['bedroom'] },
        stair_side: { at: [2460, 640, 220, 360], floor: 'plank', bare: true },
        stair_top: { at: [3020, 640, 240, 360], floor: 'plank', bare: true },
        upper_middle_2: { at: [3260, 640, 460, 360], floor: 'tatami', tags: ['bedroom'] },
        upper_passage_south: { at: [1800, 1000, 2160, 240], floor: 'plank', bare: true },
        ...row(upperSouth, 1240, 400),
      },
      holes: { over_stairs: [2680, 640, 340, 360], over_back_stairs: [3720, 640, 240, 360] },
      ways: [
        { between: ['over_stairs', 'stair_top'], at: 870, wide: 220 },
        { between: ['over_back_stairs', 'upper_passage_north'], at: 3840, wide: 220 },
        ...doors(upperNorth, 'upper_passage_north'),
        { between: ['upper_washroom', 'upper_passage_north'], at: 3760 },
        { between: ['upper_north_2', 'upper_north_3'], at: 265 },
        { between: ['upper_north_3', 'upper_north_4'], at: 265 },
        { between: ['upper_middle_1', 'upper_passage_south'], at: 2260 },
        { between: ['upper_middle_2', 'upper_passage_north'], at: 3490 },
        ...doors(upperSouth, 'upper_passage_south'),
        { between: ['upper_south_1', 'upper_south_2'], at: 1375 },
        { between: ['upper_south_4', 'upper_south_5'], at: 1375 },
      ],
      borders: [
        { between: ['front_hall', 'upper_passage_north'] },
        { between: ['front_hall', 'upper_passage_south'] },
        { between: ['stair_side', 'upper_passage_north'] },
        { between: ['stair_side', 'upper_passage_south'] },
        { between: ['stair_top', 'upper_passage_north'] },
        { between: ['stair_top', 'upper_passage_south'] },
        { between: ['over_stairs', 'upper_passage_north'], ...rail },
        { between: ['over_stairs', 'upper_passage_south'], ...rail },
        { between: ['over_stairs', 'stair_side'], ...rail },
        { between: ['over_back_stairs', 'upper_passage_south'], ...rail },
      ],
      things: [
        ...furnish(upperNorth, 'north'),
        { is: 'washstand', in: 'upper_washroom', by: ['north', 180], long: 200 },
        { is: 'cabinet_low', in: 'upper_middle_1', by: ['north', 200] },
        { is: 'cabinet_low', in: 'upper_middle_2', by: ['south', 230] },
        ...furnish(upperSouth, 'south'),
      ],
    },
  ],
  stairs: [
    { from: 'stair_hall', to: 'stair_top', at: [2690, 760, 330, 220], climb: 'east', steps: 11 },
    { from: 'back_hall', to: 'upper_passage_north', at: [3730, 640, 220, 330], climb: 'north', steps: 11 },
  ],
});
