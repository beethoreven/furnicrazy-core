import { ContentError, createMatch, loadScene } from '../src/index.ts';
import { allModes, makeRules, objectRules, readyFurniture } from './index.ts';

const PLAYERS = 8;
const FURNITURE = 12;

/** What keeps a house file from being played: it has to be sound, and hold a full match in every mode. Empty if nothing does. */
export function problemsWith(text: string): string[] {
  try {
    const scene = loadScene(text, objectRules);
    const kinds = readyFurniture();
    const picks = Array.from({ length: PLAYERS }, (_, i) => kinds[i % kinds.length]!);
    for (const mode of allModes) createMatch(scene, makeRules({ ...mode.rules, furniture: FURNITURE }), picks, kinds, 1);
    return [];
  } catch (error) {
    if (error instanceof ContentError) return error.issues;
    throw error;
  }
}
