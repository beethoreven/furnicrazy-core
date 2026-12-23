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
  it('refuses what is not a house at all', () => {
    expect(problemsWith('{')).toEqual(['the file is not valid JSON']);
    expect(problemsWith('null').length).toBeGreaterThan(0);
  });
});
