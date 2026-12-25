import type { SceneFile } from '../src/scene/format.ts';
import { atriumHouse } from './scenes/atrium_house.ts';
import { cityFlat } from './scenes/city_flat.ts';
import { courtHouse } from './scenes/court_house.ts';
import { demoHouse } from './scenes/demo_house.ts';
import { fourWings } from './scenes/four_wings.ts';
import { hedgeFarm } from './scenes/hedge_farm.ts';
import { hotSpringInn } from './scenes/hot_spring_inn.ts';
import { porchHouse } from './scenes/porch_house.ts';
import { roundVilla } from './scenes/round_villa.ts';
import { streetInn } from './scenes/street_inn.ts';
import { tallHouse } from './scenes/tall_house.ts';
import { threeWings } from './scenes/three_wings.ts';
import { townHouse } from './scenes/town_house.ts';

/** A published drawing that the rooms of a house follow, with ways and rooms wider, added or left out. */
export interface HouseSource {
  /** The building in the drawing. */
  building: string;
  /** Who made the drawing, and where and when it came out. */
  credit: string;
  page: string;
  licence: { name: string; page?: string; en: { name: string } };
  en: { building: string; credit: string };
}
export interface HouseFile {
  /** One sentence for whoever chooses. */
  about: string;
  en: { name: string; about: string };
  /** How many players it is best for. */
  suits: [least: number, most: number];
  scene: SceneFile;
  /** Left out where the house was made up for the game. */
  source?: HouseSource;
}

const PUBLIC_DOMAIN = { name: '公有領域', en: { name: 'Public domain' } };
const CC_BY = { name: 'CC BY 4.0', en: { name: 'CC BY 4.0' }, page: 'https://creativecommons.org/licenses/by/4.0/' };
const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`;

/** To practise in. Too small for a match against others. */
export const practiceHouse: HouseFile = {
  about: '四個小房間，練習用。',
  en: { name: 'Practice Cottage', about: 'Four small rooms to practice in.' },
  suits: [1, 2],
  scene: demoHouse,
};
/** What a room may choose from, smallest first. */
export const houses: HouseFile[] = [
  {
    scene: cityFlat,
    suits: [2, 4],
    about: '前半是一間接一間的客廳、書房和餐廳，後半是走廊和臥室，兩邊都能繞圈。',
    en: {
      name: 'Big City Apartment',
      about: 'Living room, study and dining room open into each other at the front, with a corridor and bedrooms behind. You can run in circles on both sides.',
    },
    source: {
      building: '美國紐約 Alwyn Court 公寓，1909 年',
      credit: 'Harde & Short 設計，刊於 The World’s Loose Leaf Album of Apartment Houses，1910；紐約公共圖書館藏',
      en: {
        building: 'Alwyn Court apartments, New York, USA, 1909',
        credit: 'Designed by Harde & Short, from The World’s Loose Leaf Album of Apartment Houses, 1910; The New York Public Library',
      },
      page: commons('Typical_floor_plan_of_Alwyn_Court_(NYPL_b11389518-417294).jpg'),
      licence: PUBLIC_DOMAIN,
    },
  },
  {
    scene: tallHouse,
    suits: [3, 6],
    about: '一樓車庫、二樓臥室、三樓神明廳和露台。從天井往下跳最快，但是會頭暈。',
    en: {
      name: 'Three-Story Townhouse',
      about:
        'Garage on the first floor, bedrooms on the second, altar room and terrace on the third. Jumping down the light well is the fastest way, but leaves you dizzy.',
    },
  },
  {
    scene: hotSpringInn,
    suits: [2, 6],
    about: '走廊繞著每一群房間和中庭，最裡面有大浴池和露天溫泉。',
    en: {
      name: 'Hot Spring Inn',
      about: 'Corridors wind around every group of rooms and the courtyards, with a big bath and an open-air spring at the far end.',
    },
    source: {
      building: '日本大名宅邸的一部分',
      credit: 'Miyasaki 繪，刊於 Edward S. Morse, Japanese Homes and Their Surroundings，圖 99',
      en: {
        building: "Part of a daimyo's residence, Japan",
        credit: 'Drawn by Miyasaki, from Edward S. Morse, Japanese Homes and Their Surroundings, fig. 99',
      },
      page: commons('JapanHomes099_PLAN_OF_A_PORTION_OF_A_DAIMIO%27S_RESIDENCE.jpg'),
      licence: PUBLIC_DOMAIN,
    },
  },
  {
    scene: courtHouse,
    suits: [2, 7],
    about: '兩層樓圍著一個天井。二樓迴廊的欄杆有缺口，跳下去最快，但是會頭暈。',
    en: {
      name: 'Courtyard Villa',
      about: 'Two stories around a courtyard. The upstairs gallery has gaps in its railing: jumping down is the fastest way, but leaves you dizzy.',
    },
    source: {
      building: '美國帕薩迪納 Irwin House，1903～1906 年',
      credit: 'Greene & Greene 設計；Ralston H. Nagata、Stanley A. Westfall 測繪，Historic American Buildings Survey CA-1985，1968',
      en: {
        building: 'Irwin House, Pasadena, USA, 1903–1906',
        credit: 'Designed by Greene & Greene; measured by Ralston H. Nagata and Stanley A. Westfall, Historic American Buildings Survey CA-1985, 1968',
      },
      page: commons('Theodore_Irwin_House,_240_North_Grand_Avenue,_Pasadena,_Los_Angeles_County,_CA_HABS_CAL,19-PASA,6-_(sheet_6_of_14).png'),
      licence: PUBLIC_DOMAIN,
    },
  },
  {
    scene: porchHouse,
    suits: [3, 8],
    about: '兩層樓、前後各一座樓梯，還有大門廊、溫室和僕人住的側翼。',
    en: { name: 'Victorian Mansion', about: "Two stories with stairs at the front and the back, a big porch, a conservatory and a servants' wing." },
    source: {
      building: '美國哈特福的馬克吐溫故居，1874 年',
      credit: 'Edward Tuckerman Potter 設計；Historic American Buildings Survey CT-359，美國國家公園管理局測繪，1995',
      en: {
        building: 'Mark Twain House, Hartford, USA, 1874',
        credit: 'Designed by Edward Tuckerman Potter; Historic American Buildings Survey CT-359, measured by the U.S. National Park Service, 1995',
      },
      page: commons('Mark_Twain_House_-_HABS_drawing_00003a.jpg'),
      licence: PUBLIC_DOMAIN,
    },
  },
  {
    scene: townHouse,
    suits: [3, 8],
    about: '榻榻米房間排成棋盤，中間隔著拉門，門一關就看不到另一邊。',
    en: { name: 'Japanese Townhouse', about: 'Tatami rooms laid out like a chessboard with sliding doors in between. Close one and nobody sees through.' },
    source: {
      building: '日本竹原的森川邸，1912 年',
      credit:
        'Ayaz Fazeel Hosham、Tetsu Kubota, Effects of Building Microclimate on the Thermal Environment of Traditional Japanese Houses during Hot-Humid Summer, Buildings 2019, 9(1), 22，圖 2(f)',
      en: {
        building: 'Morikawa residence, Takehara, Japan, 1912',
        credit:
          'Ayaz Fazeel Hosham and Tetsu Kubota, Effects of Building Microclimate on the Thermal Environment of Traditional Japanese Houses during Hot-Humid Summer, Buildings 2019, 9(1), 22, fig. 2(f)',
      },
      page: 'https://doi.org/10.3390/buildings9010022',
      licence: CC_BY,
    },
  },
  {
    scene: streetInn,
    suits: [4, 8],
    about: '兩層樓，十幾間長得一樣的客房。哪一間多了一件傢俱，要靠自己記。',
    en: {
      name: 'Old Street Inn',
      about: 'Two stories and more than a dozen guest rooms that all look the same. Which one has a new piece of furniture is up to you to remember.',
    },
    source: {
      building: '臺東關山的 Jabin Hotel',
      credit:
        'Yun-Shang Chiou、Joan Stephanie Elizalde, Thermal Performances of Three Old Houses: A Comparative Study of Heterogeneous Vernacular Traditions in Taiwan, Sustainability 2019, 11(19), 5538，表 2',
      en: {
        building: 'Jabin Hotel, Guanshan, Taitung, Taiwan',
        credit:
          'Yun-Shang Chiou and Joan Stephanie Elizalde, Thermal Performances of Three Old Houses: A Comparative Study of Heterogeneous Vernacular Traditions in Taiwan, Sustainability 2019, 11(19), 5538, table 2',
      },
      page: 'https://doi.org/10.3390/su11195538',
      licence: CC_BY,
    },
  },
  {
    scene: roundVilla,
    suits: [4, 8],
    about: '中間一個大廳，四面長得一樣，很容易弄不清楚自己在哪一邊。',
    en: { name: 'Rotunda Villa', about: 'A great hall in the middle and four sides that look the same. It is easy to forget which one you are on.' },
    source: {
      building: '義大利維琴察的圓廳別墅，約 1566 年起建',
      credit: 'Andrea Palladio 設計；Ottavio Bertotti Scamozzi 繪, Les batimens et les desseins de Andre Palladio，1776～1783；波蘭國家圖書館藏',
      en: {
        building: 'Villa La Rotonda, Vicenza, Italy, begun c. 1566',
        credit:
          'Designed by Andrea Palladio; drawn by Ottavio Bertotti Scamozzi, Les batimens et les desseins de Andre Palladio, 1776–1783; National Library of Poland',
      },
      page: commons('Les_batimens_et_les_desseins_de_Andre_Palladio_1776-1783_(23547396).jpg'),
      licence: PUBLIC_DOMAIN,
    },
  },
  {
    scene: hedgeFarm,
    suits: [4, 8],
    about: '農舍、穀倉和溫室，花園裡有樹籬迷宮。',
    en: { name: 'Hedge Farm', about: 'A farmhouse, a barn and a greenhouse, with a hedge maze in the garden.' },
  },
  {
    scene: threeWings,
    suits: [5, 8],
    about: '正廳和左右廂房圍著紅磚大埕，牆外有巷子和水池。',
    en: { name: 'Three-Sided Farmhouse', about: 'A main hall and two wings around a red brick yard, with an alley and a pond outside the wall.' },
  },
  {
    scene: atriumHouse,
    suits: [5, 8],
    about: '有水池的大廳通往柱子圍起來的大花園，廚房那邊還有一個小院子。',
    en: { name: 'Roman Atrium House', about: 'A hall with a pool leads to a large garden ringed by columns, and there is another small yard by the kitchen.' },
    source: {
      building: '龐貝的維提之家，西元 1 世紀',
      credit: 'August Mau, Pompeii: Its Life and Art，1907',
      en: { building: 'House of the Vettii, Pompeii, 1st century', credit: 'August Mau, Pompeii: Its Life and Art, 1907' },
      page: commons('Floor_Plan_of_the_House_of_the_Vettii_Pompeii_(VI_15,1)_by_August_Mau_1907.jpg'),
      licence: PUBLIC_DOMAIN,
    },
  },
  {
    scene: fourWings,
    suits: [5, 8],
    about: '正屋圍著中庭，兩側隔著水池小院還有一整排廂房，小圈外面還有大圈。',
    en: {
      name: 'Grand Courtyard House',
      about: 'The main house surrounds a courtyard. Beyond small yards with ponds, a row of rooms runs along either side: a big loop around the small one.',
    },
    source: {
      building: '臺北林安泰古厝，清代',
      credit: '臺北市政府民政局，林安泰古厝民俗文物館〈內院空間配置圖〉',
      en: {
        building: 'Lin An Tai Historical House, Taipei, Taiwan, Qing dynasty',
        credit: 'Department of Civil Affairs, Taipei City Government, Lin An Tai Historical House and Museum, map of the inner courts',
      },
      page: 'https://linantai.taipei/News_Content.aspx?n=48C7E65E1F3C887C&sms=24C47CD80635FB3D&s=E7DD61D58A7F2C18',
      licence: {
        name: '政府網站資料開放宣告',
        en: { name: 'Open data declaration for government websites' },
        page: 'https://linantai.taipei/News_Content.aspx?n=8311477C76C7F4E8&s=AC858C99BC17FFE6&sms=EF6381BF21009E28',
      },
    },
  },
];

/** Another house for every match. */
export const ANY = 'any';
export const allHouses: SceneFile[] = [practiceHouse, ...houses].map((h) => h.scene);
export const houseById = (id: string) => allHouses.find((h) => h.id === id) ?? allHouses[0]!;
/**
 * The house of a match. Where it is left to chance, `seed` picks one that suits so many players, and not the one they
 * have just been in.
 */
export function houseFor(id: string, seed: number, players: number, before?: string): SceneFile {
  if (id !== ANY) return houseById(id);
  const suited = houses.filter(({ suits: [least, most] }) => players >= least && players <= most);
  const others = suited.filter((h) => h.scene.id !== before);
  const list = [others, suited, houses].find((l) => l.length > 0)!;
  return list[seed % list.length]!.scene;
}
export { demoHouse };
