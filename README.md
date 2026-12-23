# furnicrazy-core

傢俱瘋（furnicrazy）的遊戲規則和內容。伺服器和網頁共用這一份。

## 專案報告

傢俱瘋是在瀏覽器玩的多人對戰遊戲：每個玩家是一件傢俱，混在一屋子一模一樣的假傢俱裡，動起來攻擊別人，再躲回去，最後留下的人獲勝。

這個套件不碰畫面、網路和系統時間，所以同一份程式可以在伺服器、瀏覽器和測試裡執行。

| 資料夾 | 內容 |
|---|---|
| `src` | 規則：移動、推擠、動作、視線、場景檔的檢查與編譯、一場對戰的開始與進行 |
| `content` | 內容：每件傢俱、每個人物、每種固定擺設各一個檔案，加上房子和模式 |
| `protocol` | 伺服器和網頁之間的訊息格式 |
| `test` | 自動測試 |

- **規則不認識任何一件傢俱。** 新增傢俱只加一個檔案，並列入 `content/index.ts`。`ready` 是 `false` 的傢俱不會出現在對戰裡。
- **躲著的玩家和假傢俱是同一種東西。** `viewOf` 算出一位玩家可以知道的全部資訊，兩者的欄位完全相同。`key` 只能留在伺服器，送出前要換成每位玩家各自的代號。
- **同樣的種子得到同樣的對戰。** 世界狀態是單純的資料，複製成 JSON 之後可以繼續執行。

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

發布：改 `package.json` 的版本，推送同名的標籤（例如 `v0.2.0`）。GitHub Actions 會測試、建置，並把套件放到該版本的 Release。

---

# furnicrazy-core (English)

The rules and content of furnicrazy, shared by its server and its web client.

## Project Report

furnicrazy is a multiplayer browser game. Every player is a piece of furniture among identical decoys, comes alive to attack, and hides again. The last one standing wins.

This package touches no screen, network or clock, so the same code runs on the server, in the browser and in tests.

| Folder | Contents |
|---|---|
| `src` | Rules: movement, pushing, actions, sight, checking and compiling scene files, starting and running a match |
| `content` | Content: one file per piece of furniture, person and fixed object, plus houses and modes |
| `protocol` | Messages between server and web client |
| `test` | Automated tests |

- **The rules know no particular furniture.** Adding a piece takes one file and one line in `content/index.ts`. Furniture with `ready: false` never appears in a match.
- **A hidden player and a decoy are the same kind of thing.** `viewOf` returns everything one player may know, with exactly the same fields for both. `key` stays on the server and must be replaced by an id of the viewer's own before sending.
- **The same seed gives the same match.** The world is plain data; a JSON copy continues identically.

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

To release, raise the version in `package.json` and push a tag of the same name, such as `v0.2.0`. GitHub Actions tests and builds it and attaches the package to that version's release.
