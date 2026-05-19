# Plan — (A) Scaffold + (B) 純関数モジュール + ユニットテスト

> task-id: scaffold-pure-modules / branch: feat/slate-implementation
> SSOT: docs/04 §1,§2,§3,§5 / docs/03 §2,§5,§10,§11 / docs/02 §4(トークン)
> 一次情報読了: key-engine.jsx, helpers.jsx, styles.css, app.jsx(history 部)

## 0. スコープ確認

- (A) Vite + React + TypeScript + Vitest を repo root に scaffold。
- (B) `key-engine` / `coords` / `mermaid` / `history` を純関数 TS 化 + Vitest。
- `state` / `components` / `persistence` は **骨格(ディレクトリ + 型 + 空 index)のみ**。
- docs/ design_handoff_shogi_notes/ は read-only(触らない)。Tauri 化は M8(今回対象外)。

## 1. 技術スタックとバージョン方針

ローカル: Node v24.15.0 / npm 11.12.1(検証済み)。

| 項目 | 採用 | 理由 |
|---|---|---|
| ビルド | Vite 7 系(`npm create vite@latest` 最新) | 04 §1「ビルドは Vite」 |
| UI | React 19 系 + react-dom | 04 §1「React(プロトタイプ準拠)」 |
| 言語 | TypeScript 5 系 | スコープ指定(TS 化) |
| テスト | Vitest 3 系 + @vitest/coverage-v8 | 04 §5「Vitest 想定」 |
| property test | fast-check(devDep) | 04 §5「座標変換 property test」 |
| テンプレ | `react-ts`(Vite 公式) | prevailing/最小 |

バージョンは `npm create vite@latest`/`npm i` 解決の最新安定を採用し
`plan` 段階でピン留めはしない(`result.md` に確定版を記録)。Tauri 依存は
今回入れない(M8 で別タスク)。

### TS 化の型方針(JS プロトタイプ → TS)

- プロトタイプの**挙動は不変**(NFR-2)。型注入のみで実装ロジックは逐語移植。
- `strict: true`。`any` 不使用。判別共用体で表現:
  - `matchBuffer` 返り値 = `MatchResult` 判別共用体(`kind` で `done|pending|reject`)。
  - `done` の `cmd` は `Command` 判別共用体(`type` フィールドで全 16 種)。
- `dir` は `'h'|'j'|'k'|'l'` リテラル型。`DIR` は `Record<Dir, {dc;dr;arrow}>`
  を `as const` 由来で型付け。
- `coords` の数値は `number`(0-index col/row, 1..9 suji/dan は型レベルでは
  区別せず JSDoc/命名で表現。over-engineering 回避)。
- `parseKey` は `split(',').map(Number)` を踏襲(プロトタイプ挙動を変えない)。
- `window` への代入(key-engine.jsx L87 / helpers.jsx L99-104)は **撤去**し
  `export` に置換(04 §3 明記)。dev hook は今回スコープ外(M8)。

## 2. ディレクトリ / ファイル構成ツリー

```
/(repo root)
  package.json                 # アプリの package.json(root)
  index.html                   # Vite エントリ(#root マウント)
  vite.config.ts               # Vite + Vitest(test ブロック) ※test を vite に同居
  tsconfig.json                # app 用(strict)
  tsconfig.node.json           # vite.config 用
  .gitignore                   # node_modules/ dist/ coverage/
  src/
    main.tsx                   # React マウント(最小・骨格)
    App.tsx                    # 骨格(後続Mで実装)プレースホルダ
    vite-env.d.ts
    styles/
      tokens.css               # :root トークン逐語(02 §4)
      app.css                  # 残り全スタイル逐語(styles.css の :root 以外)
    key-engine/
      index.ts                 # matchBuffer 純関数 + 型 re-export
      types.ts                 # MatchResult / Command / Dir
    coords/
      index.ts                 # 座標変換・DIR・cellKey/parseKey/inBounds
    mermaid/
      index.ts                 # exportMermaid
    history/
      index.ts                 # cloneLayers + undo/redo スタック操作
    state/
      types.ts                 # AppState / Layer / Cell / Arrow / Mode(03 §11)
      index.ts                 # 骨格(re-export のみ。中身は後続M)
    components/
      index.ts                 # 骨格(空。後続Mで 1ファイル/コンポーネント)
    persistence/
      index.ts                 # 骨格(空。後続M / M7-8)
  tests/  (または src 各所 *.test.ts — vitest 慣習に合わせ co-locate)
    key-engine.test.ts
    coords.test.ts
    mermaid.test.ts
    history.test.ts
```

判断: テストは **`src/<mod>/*.test.ts` co-locate**(Vite+Vitest の prevailing)。
`tests/` 集約は採らない。styles は **tokens / app の2分割**(04 §3「グローバル
トークン(:root)+ コンポーネント別スタイル」に沿う。値は逐語・無改変)。

## 3. styles.css 移植方針

- `styles.css` L6-26 の `:root{...}` ブロック → `src/styles/tokens.css` に
  **逐語コピー**(色9+モード色, green/yellow/orange/red/blue/aqua/purple,
  `--mono`)。値の改変禁止(NFR-2 / 02 §4 MUST)。
- 残り全規則(L28-451: html/body, .win, .titlebar, .body grid, .panel,
  .board, .sticky, .focus-*, .arrows-svg, .minimap, .cheats, .status,
  .overlay-*, kbd, scrollbar, @keyframes blink, .cmd-caret)を
  `src/styles/app.css` に**逐語コピー**(セレクタ・値・コメント含め無改変)。
- `app.css` 先頭で `@import './tokens.css';`。`main.tsx` で `app.css` を import。
- インラインstyleのCSSクラス化(04 §3 の「検討」)は **今回やらない**
  (components 実装=後続M。スコープ厳守)。
- 旧名 "shogi-notes" は CSS にコメント以外で出現しない(CSS は無改変で問題なし。
  ブランド差し替えは components/title の話=後続M)。

## 4. 純関数 公開API署名案

### 4.1 `src/key-engine/types.ts`

```ts
export type Dir = 'h' | 'j' | 'k' | 'l';
export type Command =
  | { type: 'JUMP'; suji: number; dan: number }
  | { type: 'MOVE'; count: number; dir: Dir }
  | { type: 'X' } | { type: 'DD' } | { type: 'YY' } | { type: 'P' }
  | { type: 'JUMP_HOME' } | { type: 'JUMP_END' } | { type: 'UNDO' }
  | { type: 'ARROW'; dir: Dir }
  | { type: 'INSERT' } | { type: 'SEARCH_MODE' } | { type: 'CMD_MODE' }
  | { type: 'HELP' }
  | { type: 'SEARCH_NEXT'; dir: 1 | -1 };
export type MatchResult =
  | { kind: 'done'; cmd: Command }
  | { kind: 'pending' }
  | { kind: 'reject' };
```

### 4.2 `src/key-engine/index.ts`

```ts
export function matchBuffer(buf: string): MatchResult
```
判定順は key-engine.jsx L10-85 を**逐語**で踏襲(03 §2.1 表の評価順 1..16
と完全一致): `^[1-9][1-9]$`(JUMP) → MOVE → X → DD → YY → P →
`gg`/`G` → `u` → `z[hjkl]` → `i`/`a` → `/` → `:` → `?` → `n` → `N` →
prefixOk(`^[1-9]\d*$` / `^([1-9]\d*)?d$` / `^([1-9]\d*)?y$` / `g` / `z`)
→ それ以外 reject。空 buf は `{kind:'pending'}`(L11)。`window` 代入撤去。

### 4.3 `src/coords/index.ts`(helpers.jsx L4-39 逐語)

```ts
export const KANJI_DIGITS: readonly string[]   // ['一'..'九']
export const ARABIC_DIGITS: readonly string[]  // ['1'..'9']
export const DIR: Record<Dir, { dc: number; dr: number; arrow: string }>
export function colToSuji(col: number): number   // 9 - col
export function rowToDan(row: number): number    // row + 1
export function sujiToCol(suji: number): number  // 9 - suji
export function danToRow(dan: number): number    // dan - 1
export function coordStr(col: number, row: number): string          // "5五"
export function coordKanji(col: number, row: number): { suji: string; dan: string }
export function cellKey(col: number, row: number): string           // "col,row"
export function parseKey(k: string): { col: number; row: number }
export function inBounds(col: number, row: number): boolean
```
`Dir` は `key-engine/types` から import(単一の真実源。重複定義しない)。

### 4.4 `src/mermaid/index.ts`(helpers.jsx L43-88 逐語)

```ts
export interface MermaidLayer {
  cells?: Record<string, { text: string }>;
  arrows?: { fromCol: number; fromRow: number; dir: Dir }[];
}
export function exportMermaid(
  layer: MermaidLayer,
  opts?: { direction?: string }   // default { direction: 'TD' }
): string
```
ノード集合=cells キー ∪ arrows の from/to。ソート
`A.row-B.row || A.col-B.col`。ID `n{colToSuji}{rowToDan}`。ラベル無し時
`coordStr`。エスケープ `"`→`#quot;`、`\n`→`<br/>`。出力 `lines.join('\n')`。
`Layer` 型は state/types の `Layer` と構造互換になるよう設計(将来 import 統一)。

### 4.5 `src/history/index.ts`(helpers.jsx cloneLayers + app.jsx L66-221)

```ts
export const MAX_HISTORY = 60;                       // 03 §9 / app.jsx L13
export function cloneLayers(layers: Layer[]): Layer[] // helpers.jsx L91-97 逐語
// スタック操作を純関数として切り出し(app.jsx の useState 依存を撤去):
export function pushHistory(
  undo: Layer[][], layers: Layer[], maxHistory?: number
): { undo: Layer[][]; redo: Layer[][] }
// → undo に cloneLayers(layers) を push、超過で先頭 shift、redo は [] にクリア
export function popUndo(
  undo: Layer[][], redo: Layer[][], current: Layer[]
): { undo: Layer[][]; redo: Layer[][]; layers: Layer[] } | null
// → null = 'already at oldest'(空)。current を redo へ、undo 末尾を layers に
export function popRedo(
  undo: Layer[][], redo: Layer[][], current: Layer[]
): { undo: Layer[][]; redo: Layer[][]; layers: Layer[] } | null
// → null = 'already at newest'。対称
```
注: app.jsx は React `setState` クロージャで実装。今回は**純関数化**して
同じ不変条件(深さ60で最古drop, undo→redo移送, 空時 null)をテスト可能に
する。flashMsg('already at oldest/newest') 等の UI 副作用は `null` 返却で
表現し state 層(後続M)が担う。

### 4.6 `src/state/types.ts`(03 §11 逐語)

```ts
export type Mode = 'NORMAL' | 'INSERT' | 'COMMAND' | 'SEARCH';
export interface Cell { text: string }
export interface Arrow { fromCol: number; fromRow: number; dir: Dir }
export interface Layer {
  id: string; name: string;
  cells: Record<string, Cell>;
  arrows: Arrow[];
}
export interface AppState {
  layers: Layer[]; activeIdx: number;
  cursor: { col: number; row: number };
  mode: Mode; editBuffer: string; cmdValue: string;
  searchQuery: string; searchMatches: string[]; searchIdx: number;
  undoStack: Layer[][]; redoStack: Layer[][];
  clipboard: { text: string } | null;
  pendingBuf: string; showHelp: boolean; showExport: boolean;
  zoom: number; message: string;
}
// 定数(03 §11): BASE_CELL_PX=70, ZOOM_MIN=0.6, ZOOM_MAX=1.6, ZOOM_STEP=0.15
```
`coords`/`mermaid`/`history` は最終的にこの `Layer`/`Arrow`/`Dir` を共有
(型の単一真実源 = state/types。`Dir` のみ key-engine/types に置き、state は
そこから re-export して循環を避ける)。

## 4.x テストケース一覧(見出し)

### key-engine.test.ts(03 §2.1/§2.2 全パターン+境界)
- 空バッファ → pending
- JUMP: `11`,`55`,`99` / `55` が `Nj`(MOVE)より先に解決(評価順1)
- MOVE: `j`,`3j`,`12k`,`l`,`h`(count 既定1 / 多桁 count)
- X / DD / YY: 単体 + count 接頭辞(`x`,`3x`,`dd`,`5dd`,`yy`,`2yy`)
- P: `p`(count 不可 → `2p` は reject 経路)
- gg / G / u 完全一致(`g`単体=pending, `gg`=done)
- ARROW: `zh zj zk zl`(`z`単体=pending)
- INSERT: `i`,`a`(同一コマンド)
- `/`,`:`,`?`,`n`,`N` 完全一致
- pending: `5`,`12`,`d`,`5d`,`y`,`3y`,`g`,`z`
- reject: `q`,`zx`,`0`,`5q`,`gx` 等 + reject→単キー再試行の想定(エンジン
  は reject を返すだけ。再試行ロジックは state 層だが、`matchBuffer('q')`
  自体の戻りを検証しドキュメント化)
- 境界: `55` vs `5`(後者 pending)、count 接頭辞境界(`19j`)

### coords.test.ts(property + 境界)
- property(fast-check): 任意 col∈0..8 で `sujiToCol(colToSuji(col))===col`、
  row∈0..8 で `danToRow(rowToDan(row))===row`、suji/dan 1..9 往復
- `colToSuji`/`rowToDan` 既知値表(col0→筋9, col8→筋1, row0→段1)
- `coordStr(4,4)==='5五'`, `coordStr(0,0)==='9一'`, `coordStr(8,8)==='1九'`
- `coordKanji` 分割表示
- `cellKey`/`parseKey` 往復(property: 任意 0..8 ペア)
- `inBounds` 境界: (-1,0)F (0,-1)F (8,8)T (9,0)F (0,9)F (0,0)T
- `DIR` 値固定(dc/dr/arrow)

### mermaid.test.ts(スナップショット + 規約)
- 空レイヤー(`{}`/未定義 cells・arrows)→ `flowchart TD` のみ
- 付箋のみ / 矢印のみ / 付箋∪矢印端点(ノード集合)
- ソート順 `row→col`(複数升をシャッフル投入し出力順検証 / snapshot)
- ID 形式 `n{筋}{段}`(例 5五→n55, 9一→n91)
- ラベル: 付箋ありはテキスト、無し(矢印端点のみ)は coordStr
- エスケープ: `"`→`#quot;`、`\n`→`<br/>`(複合 multi-line note)
- `direction` 既定 TD / `{direction:'LR'}` 反映
- toスナップショット(03 §10 出力例と一致)

### history.test.ts(ディープ性 + スタック不変)
- `cloneLayers`: cells value `{...v}`・arrows `{...a}` が別参照(deep)、
  元 mutate が clone に波及しない / 逆も
- `pushHistory`: undo へ snapshot push、redo クリア、深さ上限で最古 drop
  (MAX_HISTORY 超過 = `length>60` で shift)
- `popUndo`/`popRedo`: 空時 null、移送方向、対称往復(push→pop で復元)
- 深さ 60 境界(61 件目で先頭 drop, 長さ 60 維持)

## 5. 曖昧点 / 実装上の判断点(要レビュー)

1. **history の純関数化境界**: app.jsx は React setState クロージャ実装
   (`doUndo`/`doRedo`/`pushHistory`)。スコープは「undo/redo スタック操作
   を純関数化しテスト(深さ60)」。→ UI 副作用(flashMsg)を除いた純粋
   スタック関数 + `cloneLayers` を提供し、`null` で空状態を表現する設計を
   採用予定。state 層(後続M)がこの純関数を呼ぶ。**この API 形状で良いか**
   (代替: スタックを単一 `History` クラス/オブジェクトにまとめる案)。
2. **deep clone の波及テスト**: cloneLayers はプロトタイプ通り cells 値と
   arrows 要素のみ shallow-spread(`{...v}` / `{...a}`)で**1段**。`text` は
   文字列なので実質 deep。テストは「元 layer の cell/arrow を mutate しても
   clone に波及しない」を検証(プロトタイプ挙動の固定化。深い入れ子は無い
   ので問題なし)。→ 仕様確認のみ、判断不要だが明示。
3. **mermaid `Layer` 型 と state `Layer` 型の関係**: mermaid は
   `cells?`/`arrows?` を optional(helpers.jsx は `|| {}`/`|| []`)。state の
   `Layer` は required。→ mermaid 側は `Partial` 互換の `MermaidLayer` を
   受け、state の `Layer` も代入可能(構造的部分型)にする方針。型重複を
   避けるため `state/types` の `Layer` を緩く受ける形にするか確認。
4. **テスト配置**: co-locate(`src/<mod>/*.test.ts`)を採用予定。集約
   `tests/` を望む場合は指示を。
5. **scaffold 手段**: `npm create vite@latest . -- --template react-ts` を
   repo root(既存 docs/ 等が存在)に対し実行 → 競合回避のため一時ディレクトリ
   に生成して必要物のみ root へ移送、または `--template` で対話回避 + 既存
   ファイル温存を確認のうえ実行。**docs/ design_handoff_shogi_notes/
   README.md を一切変更しない**ことを最優先(NFR・スコープ)。
6. **依存バージョン固定**: plan ではピン留めせず最新安定で scaffold し、
   確定版を `result.md` に記録する方針。特定バージョン要望があれば指示を。
7. **fast-check 追加**: 04 §5 が property test を要求するため devDep 追加
   予定(Vitest 標準には property runner が無い)。不可なら手書き網羅で代替。

## 6. 作業ステップ順序

1. repo root に Vite react-ts を scaffold(docs/ 等を保護。手段は §5-5 の
   判断確定後)。`.gitignore` 整備。
2. `npm i` + devDep(`@vitest/coverage-v8`, `fast-check`)。
3. `vite.config.ts` に Vitest `test` ブロック追加(environment: node で
   純関数テスト十分。components は後続M で jsdom 検討)。
4. styles 逐語移植: `tokens.css`(:root)+ `app.css`(残り全部)。無改変検証
   (`diff` で styles.css と内容一致を確認、import 追記のみ差分)。
5. `src/state/types.ts` 作成(03 §11 型)。`key-engine/types.ts`(Dir/Command
   /MatchResult)。
6. `key-engine/index.ts` 移植(window 撤去・型付け、ロジック逐語)。
7. `coords/index.ts` 移植(helpers L4-39 逐語・型付け)。
8. `mermaid/index.ts` 移植(helpers L43-88 逐語・型付け)。
9. `history/index.ts`(cloneLayers 逐語 + pushHistory/popUndo/popRedo 純関数化)。
10. `state/index.ts` `components/index.ts` `persistence/index.ts` 骨格
    (空 export / プレースホルダ)。`App.tsx`/`main.tsx` 最小マウント。
11. 4 つの `*.test.ts` を §4.x の見出し網羅で記述。
12. `npm test`(全 green / カバレッジ純関数100%目標)・`npm run build`・
    `npm run dev`(起動確認)を通す。
13. `docs/tasks/scaffold-pure-modules/result.md` に確定スタック版・成果物
    一覧・テスト結果・申し送りを記録。親へ要約返却。

## 申し送り(今回スコープ外・記録のみ)

- Tauri 化(M8)・state mutation primitives・各 React components・persistence
  実装は後続M。今回は骨格 + 型のみ。
- インライン style の CSS クラス化(04 §3「検討」)は components 実装時。
- dev/screenshot hook(03 §12)は M8 で dev フラグガード。
- ビジュアルリグレッション(04 §5)は components 実装後の別タスク。
