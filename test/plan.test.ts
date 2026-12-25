import { describe, expect, it } from 'vitest';
import { build, type Plan } from '../content/scenes/plan.ts';
import { contact, createMatch, sceneSchema } from '../src/index.ts';
import { kinds, rules, scene } from './helpers.ts';

/** Two rooms beside each other, the smaller one to the east. */
const plan = (more: Partial<Plan['storeys'][number]> = {}, others: Partial<Plan> = {}): Plan => ({
  id: 'two_rooms',
  name: 'two rooms',
  front: { room: 'large', side: 'south', at: 200 },
  storeys: [
    {
      id: 'ground',
      floor: 0,
      rooms: { large: { at: [0, 0, 800, 600], floor: 'plank' }, small: { at: [800, 0, 500, 600], floor: 'tile' } },
      ways: [{ between: ['large', 'small'], at: 300 }],
      things: [],
      ...more,
    },
  ],
  ...others,
});
const wallsOf = (p: Plan) => sceneSchema.parse(build(p)).walls;

describe('a house told by its rooms', () => {
  it('gets one wall between two rooms, with the way in it, and one all around', () => {
    const walls = wallsOf(plan());
    const inner = walls.filter((w) => w.path.every(([x]) => x === 800));
    expect(inner).toHaveLength(1);
    expect(inner[0]!.openings).toMatchObject([{ from: 180, to: 420 }]);
    expect(walls).toHaveLength(5);
  });

  it('gets no wall where two rooms are one, and a low one where it is told so', () => {
    const between = (border: object) =>
      wallsOf(plan({ ways: [], borders: [{ between: ['large', 'small'], ...border }] })).filter((w) => w.path.every(([x]) => x === 800));
    expect(between({})).toEqual([]);
    expect(between({ height: 90, look: 'rail' })).toMatchObject([{ height: 90, look: 'rail' }]);
  });

  it('lets furniture start on free floor only', () => {
    const house = scene(build(plan({ things: [{ is: 'counter', in: 'large', by: ['north', 300] }] })));
    const counter = house.solids.find((s) => s.id.startsWith('counter'))!;
    for (let seed = 0; seed < 40; seed++) {
      const { world } = createMatch(house, rules, ['pouf', 'sofa', 'fridge'], kinds, seed);
      for (const b of world.bodies) expect(contact(b, counter), `seed ${seed}`).toBeNull();
    }
  });

  it('ends a wall below the head of a stair, so that nobody runs into its top', () => {
    const { solids, storeys } = scene(
      build(
        plan(
          { rooms: { large: { at: [0, 0, 800, 600], floor: 'plank' }, small: { at: [800, 0, 500, 600], floor: 'tile' } } },
          {
            storeys: [
              plan().storeys[0]!,
              {
                id: 'upper',
                floor: 260,
                rooms: { above: { at: [800, 0, 500, 600], floor: 'plank' } },
                holes: { over: [0, 0, 800, 600] },
                ways: [{ between: ['over', 'above'], at: 120, wide: 220 }],
                things: [],
              },
            ],
            stairs: [{ from: 'large', to: 'above', at: [470, 10, 330, 220], climb: 'east', steps: 11 }],
          },
        ),
      ),
    );
    const underHead = solids.filter((s) => s.id.startsWith('wall_ground') && Math.abs(s.x - 8) < 0.1 && s.y < 2.2);
    expect(underHead.length).toBeGreaterThan(0);
    for (const s of underHead) expect(s.top).toBeLessThan(storeys[1]! - 0.25);
  });

  const mistakes: [string, Partial<Plan['storeys'][number]>, string][] = [
    ['a way beyond the common wall', { ways: [{ between: ['large', 'small'], at: 60 }] }, 'the way between large and small reaches beyond their common wall (0-600)'],
    ['a way into a room that is not there', { ways: [{ between: ['large', 'attic'], at: 60 }] }, 'way between unknown rooms large and attic'],
    ['two ways in the same place', { ways: [300, 400].map((at) => ({ between: ['large', 'small'], at })) }, 'two ways overlap between large and small'],
    ['something in front of a way', { things: [{ is: 'counter', in: 'large', by: ['east', 300] }] }, 'counter_ground_1 at 731,180 60x240 is in the way of something'],
    ['something that does not fit', { things: [{ is: 'counter', in: 'small', by: ['north', 40] }] }, 'counter_ground_1 does not fit into small'],
    ['a door without a wall to slide into', { ways: [{ between: ['large', 'small'], at: 300, wide: 500, door: true }] }, 'no wall beside door_ground_0 for it to slide into'],
  ]; // prettier-ignore
  for (const [name, change, message] of mistakes) it(`names ${name}`, () => expect(() => build(plan(change))).toThrow(message));

  it('names all mistakes at once', () => {
    const wrong = plan({ ways: [{ between: ['large', 'small'], at: 60 }], things: [{ is: 'counter', in: 'small', by: ['north', 40] }] });
    expect(() => build(wrong)).toThrow(/reaches beyond[^]*does not fit/);
  });
});
