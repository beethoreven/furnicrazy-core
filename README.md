# furnicrazy-core

傢俱瘋（furnicrazy）的遊戲規則和內容。伺服器和網頁共用這一份。

## 專案報告

傢俱瘋是在瀏覽器玩的多人對戰遊戲：每個玩家是一件假傢俱，混在一屋子一模一樣的真傢俱裡，動起來攻擊別人，再躲回去。打壞一個對手加 1 分，活到最後加 2 分，照分數排名。

這個套件不碰畫面、網路和系統時間，所以同一份程式可以在伺服器、瀏覽器和測試裡執行。

| 資料夾 | 內容 |
|---|---|
| `src` | 規則：移動、推擠、動作、視線、場景檔的檢查與編譯、一場對戰的開始與進行 |
| `content` | 內容：每件傢俱、每個人物、每種固定擺設各一個檔案，加上房子和模式 |
| `protocol` | 伺服器和網頁之間的訊息格式 |
| `test` | 自動測試 |

- **規則不認識任何一件傢俱。** 新增傢俱只加一個檔案，並列入 `content/characters.ts`。`ready` 是 `false` 的傢俱不會出現在對戰裡。
- **玩法可以疊加。** 基本規則加上任意幾個玩法（`content/modes.ts` 的 `extras`），每一個只寫屋子裡多了誰、碰到會怎樣。寶寶、大人和狗的外形、動作、頭上的記號和行為參數在 `content/npc`。
- **房子用房間來描述。** `content/scenes/plan.ts` 的 `build` 從房間、通道和擺設算出牆、開口和可以擺傢俱的地方，畫錯的地方會一次列出來。新增房子只加一個檔案，並列入 `content/houses.ts`。照公開平面圖做的房子，出處和授權寫在同一個地方，會顯示在遊戲裡。
- **玩家自己的房子先檢查再用。** `problemsWith` 列出一個檔案哪裡不能玩。房子由幾塊組成、同一處擠了幾塊（`MOST_PARTS`），以及找位置要花多少運算（`MOST_WORK`）都有上限。
- **躲著的玩家和真傢俱（程式裡叫 `decoy`）是同一種東西。** `viewOf` 算出一位玩家可以知道的全部資訊，兩者的欄位完全相同。`key` 只能留在伺服器，送出前要換成每位玩家各自的代號。
- **每件傢俱都有同一組共通能力。** 走路、跳、躲藏、視野等預設值寫在 `content/base.ts`，只有一份。攻擊和特殊攻擊寫在每件傢俱自己的檔案裡。
- **電腦玩家跟真人用一樣的按鍵。** `Computer` 每一格時間回答按了哪些鍵，只看 `viewOf` 給它的東西。它會躲開正在追人的大人和狗。
- **數值可以不改程式就調整。** `content/tuning.ts` 列出所有可以調的數值，附名稱、單位和上下限。`makeRules(玩法, 數值)` 把改過的數值疊上去。所有人用的正式數值在 `content/tuning.json`，只寫跟檔案不同的部分；遊戲伺服器會直接讀 GitHub 上最新的這一份，改了不用發新版。已經放進遊戲的傢俱，數值都在這裡改；新傢俱放進遊戲時，把最初的數值加進 `test/first_values.json`。發布過的數值代號永遠要讀得到，全部列在 `test/ever_published.json`；改名或拿掉時寫進 `RENAMED`。
- **同樣的種子得到同樣的對戰。** 世界狀態是單純的資料，複製成 JSON 之後可以繼續執行。真的對戰不用數字當種子，改傳一個函式，給每一種用途各抽一個猜不到的起始狀態。

## 架設 SOP

需要 Node.js 26（版本寫在 `.nvmrc`）。

```bash
npm ci
npm test
npm run typecheck
npm run lint
npm run build
```

`npm run build` 產生 `dist`，伺服器和網頁用的是這一份。

發布：改 `package.json` 的版本和 `protocol/index.ts` 的 `CORE_VERSION`，推送同名的標籤（例如 `v0.2.0`）。GitHub Actions 會測試、建置，並把套件放到該版本的 Release。

---

# furnicrazy-core (English)

The rules and content of furnicrazy, shared by its server and its web client.

## Project Report

furnicrazy is a multiplayer browser game. Every player is a fake piece of furniture among real ones that look the same, comes alive to attack, and hides again. Every opponent broken is a point, being whole at the end is two, and the most points win.

This package touches no screen, network or clock, so the same code runs on the server, in the browser and in tests.

| Folder | Contents |
|---|---|
| `src` | Rules: movement, pushing, actions, sight, checking and compiling scene files, starting and running a match |
| `content` | Content: one file per piece of furniture, person and fixed object, plus houses and modes |
| `protocol` | Messages between server and web client |
| `test` | Automated tests |

- **The rules know no particular furniture.** Adding a piece takes one file and one line in `content/characters.ts`. Furniture with `ready: false` never appears in a match.
- **Modes can be combined.** Any number of extras (`extras` in `content/modes.ts`) go on top of the basic rules; each only says who else is in the house and what follows when they are touched. Babies, adults and dogs, with their looks, motions, marks and the parameters of what they do, are in `content/npc`.
- **Houses are told by their rooms.** `build` in `content/scenes/plan.ts` works out walls, openings and the places where furniture may stand from rooms, ways and things, and lists every mistake at once. A new house takes one file and an entry in `content/houses.ts`. Where a house follows a published plan, its source and licence are written there too, and shown in the game.
- **Houses of players are checked before they are used.** `problemsWith` lists what keeps a file from being played. There are limits to how many parts a house has in all and in one place (`MOST_PARTS`), and to how much work it takes to find places in it (`MOST_WORK`).
- **A hidden player and real furniture (`decoy` in the code) are the same kind of thing.** `viewOf` returns everything one player may know, with exactly the same fields for both. `key` stays on the server and must be replaced by an id of the viewer's own before sending.
- **All furniture has the same abilities.** Walking, jumping, hiding, sight and so on have one set of usual values in `content/base.ts`. Attacks and special attacks are in each piece's own file.
- **Computer players press the same keys as people.** `Computer` answers which keys are down in every tick, and looks at nothing but what `viewOf` gives it.
- **Numbers can be tuned without touching the program.** `content/tuning.ts` lists every number that may be changed, with name, unit and bounds. `makeRules(mode, numbers)` puts changed numbers on top. Those that everybody plays with are in `content/tuning.json`, which holds only what differs from the files; the game server reads the newest one from GitHub, so changing it needs no release. Finished furniture is tuned only there; when a new piece goes into the game, its first values are added to `test/first_values.json`. The name of a number that has ever been published has to stay readable: all of them are in `test/ever_published.json`, and whatever is renamed or dropped goes into `RENAMED`.
- **The same seed gives the same match.** The world is plain data; a JSON copy continues identically. Real matches take a function instead of a number, which draws a start that nobody can guess for every use.

## Setup Guide

Requires Node.js 26 (see `.nvmrc`).

```bash
npm ci
npm test
npm run typecheck
npm run lint
npm run build
```

`npm run build` writes `dist`, which is what the server and the web page use.

To release, raise the version in `package.json` and `CORE_VERSION` in `protocol/index.ts`, and push a tag of the same name, such as `v0.2.0`. GitHub Actions tests and builds it and attaches the package to that version's release.
