/** A floor: pieces laid in rows. Metres. */
export interface Floor {
  id: string;
  name: string;
  en: { name: string };
  /** Along x and along y. */
  piece: [number, number];
  /** Taken in turn, so that neighbours differ. */
  colours: string[];
  /** What shows between the pieces, and how wide: beside and between the rows. */
  joint?: { colour: string; beside: number; between: number };
  /** Share of a piece by which every other row is moved along. */
  shift?: number;
}
export const allFloors: Floor[] = [
  { id: 'plank', name: '木地板', en: { name: 'Wooden floor' }, piece: [1.6, 0.25], colours: ['#e3bd88', '#d9b07a', '#e8c594', '#dcb47d'], joint: { colour: '#c39a68', beside: 0.012, between: 0.008 } },
  { id: 'plank_dark', name: '深色木地板', en: { name: 'Dark wooden floor' }, piece: [1.4, 0.22], colours: ['#a9785a', '#9c6c4f', '#b28264', '#a27256'], joint: { colour: '#7d543c', beside: 0.012, between: 0.008 } },
  { id: 'deck', name: '木棧板', en: { name: 'Decking' }, piece: [2.4, 0.14], colours: ['#cfa77c', '#c59c70', '#d6b088'], joint: { colour: '#8f6d4b', beside: 0.015, between: 0.02 } },
  { id: 'tatami', name: '榻榻米', en: { name: 'Tatami' }, piece: [1.75, 0.9], colours: ['#c3cd8d', '#cdd59a'], joint: { colour: '#7d8f58', beside: 0.02, between: 0.045 } },
  { id: 'tile', name: '磁磚', en: { name: 'Tiles' }, piece: [0.5, 0.5], colours: ['#cfe3dc', '#e8f0ea'] },
  { id: 'bath_tile', name: '浴室磁磚', en: { name: 'Bathroom tiles' }, piece: [0.3, 0.3], colours: ['#bfdcea', '#d3e8f2', '#c8e2ee'], joint: { colour: '#f4fafc', beside: 0.015, between: 0.015 } },
  { id: 'marble', name: '大理石', en: { name: 'Marble' }, piece: [1, 1], colours: ['#f1ece4', '#c9c3bd'], joint: { colour: '#b3aca5', beside: 0.006, between: 0.006 } },
  { id: 'red_brick', name: '紅磚地', en: { name: 'Red brick' }, piece: [0.44, 0.22], colours: ['#d08a6d', '#c67d61', '#d8967a', '#cb8467'], joint: { colour: '#e4c2a8', beside: 0.014, between: 0.014 }, shift: 0.5 },
  { id: 'stone', name: '石板', en: { name: 'Stone slabs' }, piece: [1.1, 0.7], colours: ['#c2c3bd', '#b5b7b2', '#cbccc6', '#bcbdb6'], joint: { colour: '#93968f', beside: 0.03, between: 0.03 }, shift: 0.4 },
  { id: 'carpet', name: '綠色地毯', en: { name: 'Green carpet' }, piece: [1.2, 1.2], colours: ['#8fa98c', '#87a184'], joint: { colour: '#a8bea5', beside: 0.03, between: 0.03 } },
  { id: 'carpet_blue', name: '藍色地毯', en: { name: 'Blue carpet' }, piece: [1.2, 1.2], colours: ['#7f9bb8', '#7792b0'], joint: { colour: '#98b1ca', beside: 0.03, between: 0.03 } },
  { id: 'earth', name: '泥土地', en: { name: 'Bare earth' }, piece: [1.7, 1.3], colours: ['#c9a783', '#c3a07c', '#cfae8b'], shift: 0.35 },
  { id: 'gravel', name: '白砂', en: { name: 'White gravel' }, piece: [4, 0.16], colours: ['#e9e4d6', '#dcd6c6'] },
  { id: 'grass', name: '草地', en: { name: 'Grass' }, piece: [1.3, 1.1], colours: ['#a9cc86', '#a1c57d', '#b2d391', '#a5c981'], shift: 0.45 },
]; // prettier-ignore

/** A wall, a fence or a hedge. */
export interface WallLook {
  id: string;
  name: string;
  top: string;
  side: string;
}
export const allWallLooks: WallLook[] = [
  { id: 'plaster', name: '白牆', top: '#fff6e6', side: '#f0dcc0' },
  { id: 'wood_wall', name: '木板牆', top: '#e7c79c', side: '#c99a69' },
  { id: 'dark_wall', name: '深色木牆', top: '#b98b69', side: '#8d6348' },
  { id: 'brick', name: '紅磚牆', top: '#eab69c', side: '#cf8468' },
  { id: 'stone_wall', name: '石牆', top: '#dcdcd4', side: '#aeb0a8' },
  { id: 'green_wall', name: '綠牆', top: '#edf3e6', side: '#b3cba6' },
  { id: 'rail', name: '欄杆', top: '#f4e3c8', side: '#c9a273' },
  { id: 'hedge_wall', name: '樹籬', top: '#8fbf72', side: '#5f9150' },
];
