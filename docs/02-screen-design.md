# 02 — 画面デザイン

> 最終更新: 2026-05-20 / 一次情報: `design_handoff_shogi_notes/`

[← index](index.md) | 前: [03 機能仕様](03-functional-spec.md) | 次: [04 実装計画](04-implementation-plan.md)

> 本書は **高忠実度リファレンス**。README §Screens/Views と Design Tokens、および
> `styles.css` / `components.jsx` を突合して構造化。README 既出の表・トークンは
> 要約せず正確に転記する。**実装とREADMEの差は脚注**で明示。

---

## 1. ウィンドウ構成

単一ウィンドウ。4 リージョン構成(README L53–72):

```
┌──────────────────────────────────────────────────────────┐
│  ●●●   Slate · main · 5五                                │  ← titlebar 32px
├──────────┬─────────────────────────────────┬─────────────┤
│  Layers  │                                 │  Minimap    │
│          │           9 × 9 Board           │             │
│  [main]  │      ┌─────────────────┐        │  Cheat      │
│  ...     │      │                 │        │  sheet      │
│          │      │     grid        │        │             │
│  200px   │      │                 │        │   240px     │
│          │      └─────────────────┘        │             │
│          │                                 │             │
│          ├─────────────────────────────────┤             │
│          │  :command / hint bar  28px      │             │
├──────────┴─────────────────────────────────┴─────────────┤
│  – NORMAL –  位置 5五  layer main           pending  …    │  ← status 24px
└──────────────────────────────────────────────────────────┘
```

- フルウィンドウ `1280 × 780px`(本実装ではリサイズ可、プロトタイプは視覚忠実度のため固定)。
- レイアウト(`styles.css` `.win` / `.body`):
  - `.win`: 1280×780、`border-radius: 12px`、`background: var(--bg0)`、`border: 1px solid #000`、window outer shadow(§5)。flex column。
  - `.body`: `display: grid; grid-template-columns: 200px 1fr 240px; grid-template-rows: 1fr 24px;`
    grid-areas `"left center right" / "status status status"`。

## 2. リージョン詳細仕様

### 2.1 Titlebar(32px)

README L76–84 / `styles.css` `.titlebar`:

- 背景: linear-gradient `#2b2c2a → #232422`(`to bottom`)。border-bottom `1px solid #000`。padding `0 12px`。
- **トラフィックライト**(左): 赤 `#ff6157` / 黄 `#ffbd2e` / 緑 `#28c93f`。12px 円、gap 8px、`box-shadow: inset 0 0 0 0.5px rgba(0,0,0,0.25)`。
- **中央タイトル**: `Slate · {layer name} · {cursor coord}`(本実装の UI 文字列は **Slate**)。[^brand]
  - 製品名(`Slate`)は `--fg0`、区切り `·` は `--fg3`(`margin: 0 6px`)、レイヤー名 `--fg2`、座標 `--green`。
  - フォント 12px、letter-spacing 0.5px、`pointer-events: none`、絶対配置で中央寄せ。

### 2.2 左パネル — Layers(200px)

README L85–100 / `styles.css` `.panel.left`:

- 背景 `--bg1`。right border `1px solid #000`。
- **ヘッダ** `.panel-h`: `LAYERS` を `--fg2` 10px、letter-spacing 1.5px、uppercase、6px 緑ドット前置。padding `10px 14px 8px`。bottom border `1px solid --line`。緑ドット `.dot` 6×6px 円。
- **レイヤーリスト** `.layers`(padding 6px、`overflow-y:auto`)。各行 `.layer`:
  - padding `6px 10px`、margin `1px 0`、border-radius 4px、flex・gap 8px。
  - 列 左→右: index(`.idx` `--fg3` 10px、width 14px)、name(`.nm` `--fg1` 12px、ellipsis)、counts(`.count` `--fg3` 10px、`{cellCount}·{arrowCount}`)。
  - **アクティブ行** `.layer.active`: background `--bg2`、name `--fg0`、`box-shadow: inset 2px 0 0 var(--green)`(緑インセット左ボーダー)、idx を `--green`、count を `--fg2`。
- **フッタ** `.layers-foot`(`--fg3` 10px、line-height 1.7、top border `1px solid --line`):
  - `Tab / ⇧Tab cycle`
  - `:layer add` name
  - `:layer del`
  - `:layer rename` name
  - `kbd`: 色 `--fg1`、padding `1px 5px`、`--line` border、radius 3px。

### 2.3 中央 — Board(flex 1)

README L101–146 / `styles.css` `.center` `.board-wrap` 他:

- センターペイン `.center-pad`: `display:flex; align-items: safe center; justify-content: safe center; padding:24px; overflow:auto; position:relative`。zoom 時はクリーンにスクロール。
- グリッドは `--cell` CSS 変数 = `Math.round(70 * zoom)`px。**セルサイズ 70×70px(zoom 100%)**。盤面 630×630 + ラベル。
- `.board-wrap`: `display:grid; grid-template-columns:auto auto; grid-template-rows:auto auto; gap:4px`。

| | col 1 | col 2 |
|---|---|---|
| row 1 | 筋ラベル(`.col-labels`) | — |
| row 2 | 9×9 盤面(`.board`) | 段ラベル(`.row-labels`) |

- **筋ラベル**(上): `9 8 7 6 5 4 3 2 1` 左→右。各 `--cell`px 幅(zoom 100% で 70px、`grid-template-columns: repeat(9, var(--cell,70px))`)centered、11px `--fg2`。カーソル列は `--green` bold(`.cur`)。
- **段ラベル**(右): `一 二 三 四 五 六 七 八 九` 上→下。各 `--cell`px 高(zoom 100% で 70px、`grid-template-rows: repeat(9, var(--cell,70px))`)、左寄せ・left padding 6px。カーソル行は `--green` bold。
- **盤面** `.board`: background `--bg1`、`outline: 1px solid --line`、9×9 grid。
- **セル** `.cell`: border `0.5px solid --line`、padding 4px、`overflow:hidden`、`position:relative`。
  - **座標ラベル** `.coord`: 絶対配置 top 2px / left 4px、8.5px `--fg3` 500-weight、letter-spacing 0.5px(例 `5五`)。
  - **カーソル升** `.cell.cursor`: background `rgba(169,182,101,0.10)`、`outline: 1.5px solid --green`(offset -1.5px)、`z-index:4`。
  - **検索一致** `.cell.search-match`: background `rgba(216,166,87,0.08)`、`outline: 1px solid --yellow`。
  - **現在の検索一致** `.cell.search-current`: background `rgba(216,166,87,0.20)`、`outline: 1.5px solid --yellow`。
- **付箋** `.sticky`(テキストがある升内):
  - `position:absolute; inset:6px`、background `--bg2`、`border-left: 2px solid --aqua`、radius 2px。
  - padding `4px 6px 4px 8px`、font 10.5px、line-height 1.35、`--fg0`。
  - `white-space:pre-wrap; word-break:break-word; overflow:hidden`、shadow `0 1px 0 rgba(0,0,0,0.4)`。
  - カーソル升の付箋は追加で `box-shadow: 0 0 0 1px rgba(169,182,101,0.4)`。
- **INSERT 時の付箋**: README L135–140 は「2px 左ボーダー `--orange`、全 outline `0 0 0 1px --orange` の textarea」と記述。実装は INSERT 時セル内 textarea を描かず **focus editor**(§2.8)へ集約する。[^insert]
- **矢印**(SVG overlay `.arrows-svg`、`position:absolute; inset:0; pointer-events:none; z-index:3`):
  - 各矢印は現升中心 → 隣升中心。`stroke:#e78a4e`、`stroke-width:2.5`、`stroke-linecap:round`。
  - 矢じり marker `id="ah"`: `path d="M 0 0 L 10 5 L 0 10 z"`、fill `#e78a4e`、`markerWidth/Height 7`、`refX 9 refY 5`、`orient auto-start-reverse`。
  - 線分: 原点から `inset = CP*0.085`(≈6 at CP=70)始点、`reach = CP - CP*0.17`(≈58)で矢じりが行き先升の縁に乗る(`components.jsx` `Board`)。

> README L142–146 は inset 固定 6 / reach `CELL_PX-12=58` と記述。実装は zoom 連動の
> `CP*0.085` / `CP-CP*0.17`(CP=70 で同値)。**実装(zoom 連動)を正**とする。

### 2.4 コマンド/ヒントバー(28px、盤下)

README L148–153 / `.cmdbar`:

- background `--bg1`、top border `1px solid --line`、padding `0 14px`、gap 8px。
- **フォントサイズの上書き関係**(`styles.css:139–153`): バー基底 `.cmdbar` は 12px、子の `.cmdbar input` も 12px。ただし NORMAL ヒントの `.cmdbar .hint` のみ **11px に上書き**される。
- **NORMAL**: pending バッファを `… {keys}`(`.hint` `--fg3` **11px**)。pending 空なら何も出さない。
- **COMMAND/SEARCH**: prefix(`.pmpt` — `:` または `/` を `--yellow`)+ インライン透明 `<input>`(`--fg0` 12px、border/outline なし)。input は autofocus(`CmdBar`)。

### 2.5 右パネル — Minimap + Cheatsheet(240px)

README L154–175 / `.panel.right`(background `--bg1`、left border `1px solid #000`):

**Minimap** `.minimap`(padding `12px 14px 4px`、bottom border `1px solid --line`):
- ヘッダ `MINIMAP`(レイヤーパネルヘッダと同型、ただし bottom border なし・padding `0 0 8px`)。
- `.mm-grid`: `aspect-ratio:1`、`background:--bg2`、`outline:1px solid --line`、9×9 grid。
- `.mm-cell`: right/bottom border `0.5px solid #1c1d1c`。付箋あり `.has`: `background:--aqua; opacity:0.65`。カーソル `.cur`: `background:--green; opacity:1; box-shadow:0 0 0 1px --green; z-index:2`。
- 矢印 overlay `.mm-svg`: SVG `viewBox="0 0 9 9"`、`line stroke="rgba(231,138,78,0.85)" stroke-width="0.08" stroke-linecap="round"`、marker なし。座標 `x1=fromCol+0.5, y1=fromRow+0.5, x2=x1+dc, y2=y1+dr`。

**Cheatsheet** `.cheats`(`flex:1`、padding `12px 14px`、font 10.5px、line-height 1.7):
4 グループ縦積み。各グループ: ヘッダ `.grp-h`(`--fg3` 9.5px、letter-spacing 1.5px、uppercase、4px 下マージン)。各行 `.row`: `justify-content:space-between`、key `.k`(`--green` 600、min-width 50px)、説明 `.d`(`--fg2` 右寄せ)。

実装 `components.jsx` `CheatSheet` のグループ・項目(README L171–175 とズーム行が差異 [^cheats]):

- **Move**: `h j k l` → `← ↓ ↑ →` · `3j` → repeat · `5五 (55)` → jump · `gg / G` → home / end
- **Edit**: `i` → sticky · `z + hjkl` → arrow · `x · dd` → delete · `yy · p` → yank/paste · `u · ⌃r` → undo/redo
- **Find**: `/text` → search · `n · N` → next / prev
- **Cmd**: `+ / -` → zoom in/out · `=` → zoom 100% · `:export` → mermaid · `:layer …` → manage · `?` → full help

### 2.6 ステータスバー(24px、全幅、最下部)

README L177–192 / `.status`(background `--bg2`、top border `1px solid #000`、11px monospace):

左→右セグメント(`StatusBar`):
- **モードピル** `.mode`: 700-weight、letter-spacing 1px、padding `0 14px`。**全モード共通で文字色 `#1a1b1a`**(`styles.css:283–286`、`.mode.NORMAL/.INSERT/.COMMAND/.SEARCH` すべてに `color:#1a1b1a`)。[^modecolor]
  - NORMAL → background `--green`、ラベル `–– NORMAL ––`
  - INSERT → background `--orange`、ラベル `–– INSERT ––`
  - COMMAND → background `--yellow`、ラベル `–– COMMAND –`
  - SEARCH → background `--yellow`、ラベル `–– SEARCH ––`
- **座標** `.coord`: `位置`(`--fg3`)+ 筋(`.suji` `--blue`)+ 段(`.dan` `--purple`)。例 `位置 5五`。
- **レイヤー** `.layer`: `layer`(`--fg3`)+ 名前(`--fg1`)。
- **zoom セグメント**: `zoom`(`--fg3`)+ `{N}%`(zoom===1 なら `--fg1`、それ以外 `--aqua`)。[^zoomstatus]
- **スペーサ** `.spacer`(flex 1)。
- **メッセージ** `.msg`(一時、`--fg2`): 例 `pasted`、`no match: foo`。
- **count** `.count`(`--aqua`): pending に count があると `×3`。
- **pending** `.pending`(`--yellow` 600、min-width 30px、右寄せ): 生の pending バッファ(例 `5d`)。

### 2.7 ヘルプ overlay(`?` / `:help`)

README L193–202 / `.overlay-bg` `.overlay`:

- 全面 backdrop `rgba(0,0,0,0.55)`、中央モーダル。
- モーダル: 幅 920px、background `--bg1`、`--line` border、radius 6px、modal shadow(§5)。
- ヘッダ `.ov-head`: `HELP`(`--fg0` 700)・サブタイトル `Slate — Vim 9×9 board`(`--fg2`、本実装の UI 文字列は **Slate**)・右に閉じヒント `? / Esc`。background `--bg2`。[^brand]
- ボディ `.ov-body`: padding `18px 24px`、3 列 grid `repeat(3, minmax(220px,1fr))`、gap `24px 36px`。
  - グループヘッダ `.h`: `--yellow` 10.5px、letter-spacing 2px、uppercase、8px 下マージン + 4px 下パディング + `1px solid --line` 下線。
  - 各行 `.r`: `justify-content:space-between`、key `.k`(`--green` 600)、説明 `.d`(`--fg1` 右寄せ)、padding `2px 0`。
- グループ: **Movement** · **Stickies** · **Arrows** · **Search** · **Layers** · **Commands**(各項目は `components.jsx` `HelpOverlay` 参照)。
- backdrop クリック or `?` / `Esc` で閉じる。

### 2.8 エクスポート overlay(`:export` / `:mermaid` / `:e`)

README L204–214 / `.overlay` + `.export-pane`:

- help と同じ backdrop + モーダルクロム。
- ヘッダ: `EXPORT` · `flowchart TD — layer: {name}` · 右に `⌘C copy · Esc close` または(コピー後)`✓ copied`(`--green`)。
- ボディ `.export-pane`: 920×520 の 2 列 grid、gap 16px。
  - **左** `.col`: ラベル `MERMAID SOURCE`、`<textarea readOnly>`(生成ソース。11.5px monospace、background `--bg0`、`--line` border、選択可、focus で自動全選択)。[^pre]
  - **右** `.col`: ラベル `PREVIEW`。
    - 空状態: `(empty layer — add stickies with i)`(`--fg3` 11px)。
    - 各付箋: `.prev-node`(`--bg2` bg、`border-left:2px solid --aqua`、padding `3px 8px`)に座標(`--fg3`)+ 1 行目、複数行なら末尾 `…`。
    - 各矢印: `.prev-edge` `↳ {from} → {to}`(`↳` `--orange`、残り `--fg2`)。
- フッタ `.copy-hint`: `--fg3` 10px、Markdown 貼付ヒント(``` ```mermaid ``` フェンス対応 — GitHub/Obsidian/Notion 等)。
- グローバル `⌘C`/`Ctrl-C`(textarea にフォーカスがない時)でソースをコピーし `✓ copied`(1.5s)。

### 2.9 focus editor(INSERT)

README L231–242 / `.focus-overlay` `.focus-editor`。詳細は [03 §1.2](03-functional-spec.md#12-focus-editorinsert-モード):

- `.focus-overlay`: `position:absolute; inset:0`、background `rgba(8,8,8,0.55)`、`backdrop-filter:blur(2px)`、中央寄せ、`z-index:50`、padding 24px。
- `.focus-editor`: 幅 `min(560px,86%)`、background `--bg2`、`border-left:3px solid --orange`、radius 4px、shadow `0 24px 64px rgba(0,0,0,0.55), 0 0 0 1px --line`、padding `14px 20px 16px`。
- ヘッダ `.head`: 座標 `.coord`(`--orange` 20px 700 letter-spacing 1.5px)、`.label`(`– INSERT –`、`--fg3` 10px uppercase letter-spacing 2px)、右 `.right`(`Esc to save`、`--fg3` 10px)。bottom border `1px solid --line`。
- textarea: `min-height:160px; max-height:320px`、透明背景、15px monospace、line-height 1.55、`--fg0`。placeholder `付箋の内容を入力…  (Esc で保存)`。
- フッタ `.foot`: top border `1px solid --line`、`Esc save` / `⌘/⌃ → save` / `Enter newline`(`--fg3`、kbd は `--fg1`)。

## 3. 状態別画面(参照スクショ)

各スクショはフルウィンドウ 1280×780(README L12–24)。

> 注: 下記スクショおよびプロトタイプのリテラルは旧名 "shogi-notes" 時点の参照画像。
> 製品名は **Slate**。本実装ではタイトルバー等の UI 文字列・ウィンドウタイトル・
> help/export ヘッダ・永続化ファイル名(`.slate.json`)は "Slate" を使用する。[^brand]

| 状態 | 画像 |
|---|---|
| 01 空ボード(カーソル 5五、NORMAL) | ![01 empty](assets/screenshots/01-empty.png) |
| 02 サンプル決定木(付箋5・矢印4、カーソルが付箋上) | ![02 populated](assets/screenshots/02-populated.png) |
| 03 INSERT(focus editor が暗転盤面に重畳) | ![03 focus-edit](assets/screenshots/03-focus-edit.png) |
| 04 ヘルプ overlay | ![04 help](assets/screenshots/04-help.png) |
| 05 Mermaid エクスポート overlay(source + preview) | ![05 export](assets/screenshots/05-export.png) |
| 06 zoom out 70%(密なボードの俯瞰) | ![06 zoom-out](assets/screenshots/06-zoom-out.png) |

## 4. デザイントークン(全転記)

`styles.css` `:root`(README L431–501)。**そのまま本実装へ移植**(MUST)。

### 4.1 色(Gruvbox 系)

```css
--bg0:   #1a1b1a;   /* deepest — window body */
--bg1:   #1f2120;   /* panels */
--bg2:   #282a28;   /* raised surfaces (stickies, mode pill) */
--bg3:   #32352f;   /* hover / bright grid */
--line:  #2c2e2b;   /* default grid line / borders */
--fg0:   #e8e1c5;   /* primary text */
--fg1:   #c4bb91;   /* secondary text */
--fg2:   #847d62;   /* dim labels */
--fg3:   #4f4d3f;   /* very dim */

--green:  #a9b665;  /* NORMAL mode, cursor */
--yellow: #d8a657;  /* COMMAND / SEARCH, pending */
--orange: #e78a4e;  /* INSERT, arrows */
--red:    #ea6962;
--blue:   #7daea3;
--aqua:   #89b482;  /* sticky accent, minimap occupied */
--purple: #d3869b;
```

その他コード内固定色: トラフィックライト `#ff6157`/`#ffbd2e`/`#28c93f`、パネル境界 `#000`、
titlebar gradient `#2b2c2a→#232422`、mm-cell border `#1c1d1c`、focus overlay `rgba(8,8,8,0.55)`、
モードピル文字色 `#1a1b1a`。

### 4.2 タイポグラフィ

```css
--mono: ui-monospace, 'JetBrains Mono', 'SF Mono', Menlo,
        Consolas, 'Liberation Mono', monospace;
```

使用サイズ(README L464): 8.5px(セル座標)、9.5px(cheats h)、10px(パネル h・kbd ヒント)、
10.5px(付箋・cheats body)、11px(列/行ラベル・status)、11.5px(export source)、
12px(titlebar・レイヤー名・cmdbar input)、15px(focus editor textarea)、20px(focus editor 座標)。

ウェイト: 400 既定、500(セル座標)、600(cheat キー)、700(モードピル・アクティブ状態・focus 座標)。

### 4.3 スペーシングスケール(README L468–476)

```
2 · 4 · 6 · 8 · 10 · 12 · 14 · 16 · 18 · 24 · 32 px
```

### 4.4 border-radius(README L478–487)

```
2px  → 付箋
3px  → kbd ヒント
4px  → レイヤー行 / コマンドバー source / focus editor
6px  → モーダル角
12px → ウィンドウ外周
50%  → トラフィックライト / パネルヘッダドット
```

### 4.5 シャドウ(README L489–497)

```
window outer:   0 0 0 1px rgba(255,255,255,0.06),
                0 30px 80px rgba(0,0,0,0.6),
                0 8px 24px rgba(0,0,0,0.4);
sticky:         0 1px 0 rgba(0,0,0,0.4);
modal:          0 12px 48px rgba(0,0,0,0.6);
focus editor:   0 24px 64px rgba(0,0,0,0.55), 0 0 0 1px var(--line);
```

### 4.6 セルサイズ

`CELL_PX = 70`(README L499–501)。矢印の inset/reach はこれに依存
(実装は zoom 連動 `CP*0.085` / `CP-CP*0.17`、CP=70 で README の `6` / `58` に一致)。
実セル px = `Math.round(70 * zoom)`、zoom ∈ `[0.6, 1.6]`。

---

[^insert]: README L135–140 はセル内 textarea(`--orange` ボーダー)を記述するが、
README L231–242 と実装 `app.jsx`/`components.jsx` は INSERT 時に **focus editor**
(§2.9)へ集約する設計。**実装(focus editor)を正**とし、セル内 textarea は採用しない。

[^cheats]: README L171–175 の Cmd グループは `:export` / `:layer …` / `?` のみで
ズーム行を含まないが、実装 `components.jsx` `CheatSheet` の Cmd グループには
`+ / -`(zoom in/out)・`=`(zoom 100%)行がある。**実装を正**とする。

[^zoomstatus]: README L177–192 のステータスバー列挙に zoom セグメントの記載はないが、
実装 `StatusBar` は zoom% セグメントを描画する。**実装を正**とする。

[^pre]: `styles.css` には `.export-pane pre` も定義されているが実装 `ExportOverlay` は
`<textarea readOnly>` を使う(`pre` は未使用)。**実装(textarea)を正**とする。

[^brand]: プロトタイプのスクショ/リテラル(`components.jsx` の TitleBar・HelpOverlay 等)は
旧名 "shogi-notes" を描画するが、製品の正式名称は **Slate**(ユーザー確定)。本実装では
タイトルバー・ウィンドウタイトル・help/export ヘッダ・永続化ファイル名(`.slate.json`)等の
UI 文字列に "Slate" を用いる。スクショは旧名時点の参照であり差し替え対象。

[^modecolor]: README L182–185 は NORMAL の文字色のみ `#1a1b1a` と明記し他モードは未記載
だが、実装 `styles.css:283–286` は `.mode.NORMAL/.INSERT/.COMMAND/.SEARCH` の **全モードに
`color:#1a1b1a`** を指定する。**実装(全モード共通 `#1a1b1a`)を正**とする。
