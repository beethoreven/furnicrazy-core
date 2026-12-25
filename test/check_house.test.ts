import { describe, expect, it } from 'vitest';
import { allHouses, problemsWith } from '../content/index.ts';

const changed = (change: (file: (typeof allHouses)[number]) => void) => {
  const file = structuredClone(allHouses[0]!);
  change(file);
  return problemsWith(JSON.stringify(file));
};

describe('checking a house', () => {
  it('finds nothing wrong with the houses that come with the game', () => {
    for (const file of allHouses) expect(problemsWith(JSON.stringify(file)), file.id).toEqual([]);
  });
  it('names what is wrong by its id, not by its place in a list', () => {
    const { id } = allHouses[0]!.zones[0]!;
    expect(changed((f) => void (f.zones[0]!.area = [5000, 5000, 100, 100]))[0]).toMatch(new RegExp(`^zones\\.${id}\\.area`));
  });
  it('refuses one without room for everybody', () => {
    expect(changed((f) => void (f.zones = [{ id: 'small', surface: 'living', area: [600, 600, 200, 200], max: 9 }]))[0]).toContain('no room for 8 players');
  });
  it('refuses one that only holds everybody if nobody picks what is large', () => {
    const small = structuredClone(allHouses[0]!);
    Object.assign(small, { size: [450, 450], storeys: [{ id: 'g', floor: 0 }], walls: [], objects: [], stairs: [], entrances: [] });
    small.surfaces = [{ id: 'floor', storey: 'g', area: [0, 0, 450, 450], look: 'plank' }];
    small.zones = [{ id: 'all', surface: 'floor', area: [0, 0, 450, 450], max: 50 }];
    expect(problemsWith(JSON.stringify(small))[0]).toContain('no room for 8 players');
  });
  it('refuses one of more parts than can be played in', () => {
    const { storey } = allHouses[0]!.surfaces[0]!;
    const pile = Array.from({ length: 60 }, (_, i) => ({
      id: `plant_${i}x`,
      storey,
      object: 'plant',
      at: [300 + (i % 9), 300] as [number, number],
      turn: 0 as const,
    }));
    expect(changed((f) => void f.objects.push(...pile))).toEqual([`"${allHouses[0]!.id}" is too complicated`]);
  });
  it('refuses floors, walls and stairs that look like nothing there is', () => {
    expect(changed((f) => void (f.surfaces[0]!.look = 'counter'))[0]).toMatch(/^surfaces\..*unknown look "counter"$/);
    expect(changed((f) => void (f.walls[0]!.look = 'constructor'))[0]).toMatch(/^walls\..*unknown look "constructor"$/);
  });
  it('refuses what is not a house at all', () => {
    expect(problemsWith('{')).toEqual(['the file is not valid JSON']);
    expect(problemsWith('null').length).toBeGreaterThan(0);
  });
});
