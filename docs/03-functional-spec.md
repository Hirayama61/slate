# 03 — 機能仕様書

> 最終更新: 2026-05-20 / 一次情報: `design_handoff_shogi_notes/`

[← index](index.md) | 前: [01 要件定義](01-requirements.md) | 次: [02 画面デザイン](02-screen-design.md)

> 本書は README とプロトタイプのソース(`app.jsx` / `key-engine.jsx` /
> `helpers.jsx` / `components.jsx`)を突合して構造化した SSOT。
> **README 本文と実装が食い違う箇所は実装を正とし、脚注で差を明示する。**

---

## 1. モード状態機械

アプリは 4 モードの状態機械(README L220–229)。モードは状態バーに表示され、
キーのディスパッチ方法を変える。

| Mode | 入る契機 | 出る契機 | 振る舞い |
|---|---|---|---|
| `NORMAL` | 起動時 / 何からでも Esc | — | キーがバッファマッチャ経由でカーソル+コマンドを駆動 |
| `INSERT` | セル上で `i` / `a` / `Enter` | `Esc`(commit) / ⌘・Ctrl+Enter(commit) | **focus editor** が盤面中央に開く |
| `COMMAND` | `:` | `Enter`(実行) / `Esc`(取消) | コマンドバーが入力を受ける |
| `SEARCH` | `/` | `Enter`(実行) / `Esc`(取消) | 検索バーが入力を受ける |

### 1.1 入力ディスパッチの優先順位(`app.jsx` グローバル keydown)

打鍵は次の順で処理される(`app.jsx` `onKey`):

1. **Esc で overlay を閉じる**: help が開いていれば閉じる → export が開いていれば閉じる。
2. **overlay 表示中(help/export)はそれ以外の入力を無視**(overlay 自身が入力を持つ)。
3. **INSERT モード**: textarea が入力を処理。グローバル側は何もしない(Esc も textarea の `onKeyDown` が commit を担う)。
4. **COMMAND / SEARCH モード**: input が入力を処理。グローバル側は Esc のみ拾って NORMAL へ戻し `cmdValue` をクリア。
5. **NORMAL モード — システムショートカット**(バッファを通さない、§3)。
6. **NORMAL モード — バッファマッチャ**(印字可能 1 文字、§2)。

> 修飾キー(meta/ctrl/alt)単独や 1 文字でないキーはバッファに入れない(`k.length !== 1` で除外)。
> これは IME 変換中の確定文字列など複数文字キーをバッファに混入させないための前提。

### 1.2 focus editor(INSERT モード)

セルが小さい(既定 zoom で 70×70px)ため、INSERT は **盤面中央に専用エディタ** を開く
(README L231–242)。背面はやや暗転+ブラー。仕様:

- 幅: センターペインの `min(560px, 86%)`。
- ヘッダ: 大きな座標(例「5四」`--orange` 20px)、`– INSERT –` ラベル、右寄せ `『Esc』to save`。
- textarea: `min-height: 160px`、`max-height: 320px`、15px monospace、line-height 1.55。
- フッタヒント: `Esc save` / `⌘/⌃ → save` / `Enter newline`。
- 開いたら autofocus、キャレットは既存テキスト末尾。
- 暗転背景(エディタ外)クリックでも commit して終了。
- textarea 内 `Tab` は `preventDefault`(タブ文字を挿入しない)。
- commit 時、テキストが空(trim 後)なら当該セルの付箋を削除、非空なら `cells[key]={text}`(`exitInsert`)。

## 2. NORMAL モード キーバッファマッチャ

NORMAL では印字可能キーをバッファ末尾に追加し、毎回 `matchBuffer(buf)` で文法照合する
(README L258–290、`key-engine.jsx`)。返り値は 3 種:

- **done**: コマンド完成 → 実行しバッファをクリア。
- **pending**: 有効な接頭辞 → 次のキーを待つ(バッファ保持)。
- **reject**: 何にもマッチせず接頭辞でもない → バッファをクリアし、**現在のキー単独を
  新規バッファとして再試行**(`app.jsx`: `fresh = matchBuffer(k)`、それも done/pending/drop)。

### 2.1 コマンド文法表(done)

`matchBuffer` の判定順(上から評価。順序依存あり):

| 評価順 | パターン | 生成コマンド | 動作 |
|---|---|---|---|
| 1 | `^[1-9][1-9]$` | `JUMP {suji,dan}` | 筋N段M へジャンプ(例 `55`→5五)。**両桁が揃うため `Nj` より先に解決** |
| 2 | `^([1-9]\d*)?[hjkl]$` | `MOVE {count,dir}` | count×方向移動(count 既定 1) |
| 3 | `^([1-9]\d*)?x$` | `X` | 付箋テキストのみ削除 |
| 4 | `^([1-9]\d*)?dd$` | `DD` | 付箋 **+ その升発の全矢印** を削除 |
| 5 | `^([1-9]\d*)?yy$` | `YY` | 現在の付箋テキストをクリップボードへ |
| 6 | `^p$` | `P` | クリップボードを現在升へ貼付(上書き) |
| 7 | `gg`(完全一致) | `JUMP_HOME` | 左上 9一 へ(内部 `{col:0,row:0}`) |
| 8 | `G`(完全一致) | `JUMP_END` | 右下 1九 へ(内部 `{col:8,row:8}`) |
| 9 | `u`(完全一致) | `UNDO` | undo |
| 10 | `^z([hjkl])$` | `ARROW {dir}` | 現在升からその方向の矢印トグル |
| 11 | `i` または `a` | `INSERT` | INSERT モードへ |
| 12 | `/`(完全一致) | `SEARCH_MODE` | SEARCH モードへ |
| 13 | `:`(完全一致) | `CMD_MODE` | COMMAND モードへ |
| 14 | `?`(完全一致) | `HELP` | ヘルプ overlay |
| 15 | `n`(完全一致) | `SEARCH_NEXT {dir:1}` | 検索 次へ |
| 16 | `N`(完全一致) | `SEARCH_NEXT {dir:-1}` | 検索 前へ |

> count の `x`/`dd`/`yy` への接頭辞は文法上受理されるが、`dispatch`(`app.jsx`)は
> count を使わず単発動作する(`X`/`DD`/`YY` に count フィールドなし)。
> `a` は `i` と完全同一(Vim の「末尾追記」のような差別化はしない)。

### 2.2 有効な pending 接頭辞

done にマッチせず以下のいずれかなら pending(`key-engine.jsx` `prefixOk`):

- `^[1-9]\d*$` — count 数字
- `^([1-9]\d*)?d$` — 2 個目の `d` 待ち
- `^([1-9]\d*)?y$` — 2 個目の `y` 待ち
- `g`(完全一致) — `gg` の 2 個目待ち
- `z`(完全一致) — 矢印方向待ち

上記以外は reject。

## 3. システムショートカット(バッファ外、NORMAL)

`app.jsx` の処理順どおり(README L291–303):

| キー | 動作 |
|---|---|
| `Cmd/Ctrl + R` | **Redo**(最優先で判定) |
| `Ctrl + C` | pending バッファをクリア(overlay も Esc 経由で閉じる) |
| `Tab` | 次のレイヤー |
| `Shift + Tab` | 前のレイヤー |
| `+` または `Shift+=` | zoom in 1 段(`Math.min(1.6, z+0.15)`、status に `zoom N%`) |
| `-` | zoom out 1 段(`Math.max(0.6, z-0.15)`) |
| `=` | zoom 100% にリセット |
| `ArrowLeft/Down/Up/Right` | `h/j/k/l` 相当(移動して pending クリア) |
| `Enter`(セル上) | `i` 相当(`enterInsert`) |
| `Esc`(NORMAL で pending あり) | pending クリア(COMMAND/SEARCH では NORMAL へ戻す) |

## 4. 座標系

`helpers.jsx` より(README L304–308):

- 内部 grid: `col 0..8` 左→右、`row 0..8` 上→下。
- 将棋: 筋 `1..9` 右→左 → `筋 = 9 - col`(`colToSuji`)。段 `一..九` 上→下 → `段 = row + 1`(`rowToDan`)。
- 逆変換: `sujiToCol = 9 - suji`、`danToRow = dan - 1`。
- `KANJI_DIGITS = ['一','二','三','四','五','六','七','八','九']`、`ARABIC_DIGITS = ['1'..'9']`。
- `coordStr(col,row)` = `` `${9-col}${KANJI_DIGITS[row]}` ``(例 `5五`)。
- `coordKanji(col,row)` = `{ suji: String(9-col), dan: KANJI_DIGITS[row] }`(状態バーの分割表示用)。
- `cellKey(col,row)` = `"col,row"`、`parseKey("c,r")` = `{col,row}`。
- `inBounds(col,row)` = `0≤col<9 && 0≤row<9`。
- 起動カーソルは `{col:4,row:4}` = 5五。`gg`→`{0,0}`(=9一)、`G`→`{8,8}`(=1九)。

## 5. 矢印データモデル

- レイヤーごとに `{ fromCol, fromRow, dir }` の配列で保持。`dir ∈ 'h'|'j'|'k'|'l'`。
  行き先は暗黙(README L311–318)。
- `DIR`(`helpers.jsx`): `h={dc:-1,dr:0,arrow:'←'}`、`l={dc:1,dr:0,arrow:'→'}`、
  `j={dc:0,dr:1,arrow:'↓'}`、`k={dc:0,dr:-1,arrow:'↑'}`。行き先 = `(fromCol+dc, fromRow+dr)`。
- 行き先が盤外になる矢印は拒否し、状態バーに `out of bounds`(`toggleArrow`)。
- 同じ `(col,row,dir)` の矢印が既にあれば削除、なければ追加(トグル、`z{dir}` 再押下で消える)。

## 6. レイヤー

- レイヤー型: `{ id, name, cells: { [key]: { text } }, arrows: [...] }`。`key = "col,row"`(0-index)。
- レイヤー 0 は既定 `main`。`id` は `'L' + Math.random().toString(36).slice(2,7)`(`freshLayer`)。
- `:layer add [name]` / **別名 `:layer new`** — 新規レイヤーを作って切替。自動名 `layer-{layers.length+1}`。
- `:layer rename <name>` / **別名 `:layer mv`** — 現レイヤーをリネーム。arg なしは `usage: :layer rename <name>`。
- `:layer del` / **別名 `:layer rm` / `:layer delete`** — 現レイヤー削除。**1 つだけのときは拒否**(`cannot delete last layer`)。削除後 `activeIdx = max(0, activeIdx-1)`。
- `Tab`/`⇧Tab` で循環(`cycleLayer`、剰余で wrap)。マウスでサイドパネル行クリックでも切替(fallback)。

> 別名 `new/mv/rm/delete` のみ README L325–327 未記載(auto-name 規則は README L325 にあり)。
> 実装(`app.jsx` `runCommand`)はこれら別名を受理する。
> **SSOT では別名も正式仕様**とする(レビュー決定どおり)。

## 7. 検索

- `/{query}`: **現レイヤー** の全付箋テキストを大小無視の部分一致で検索(README L330–335、`runSearch`)。
- 走査順は `for r(0..8){ for c(0..8) }`(=上から下・**画面左→右**=筋9→筋1)。一致升キーを配列に収集。
- 一致があれば `searchIdx=0`、カーソルを先頭一致へ移動、`{n} match(es)` を表示。
- 一致なしは `no match: {q}`、`searchIdx=-1`。
- `n`/`N`(`searchStep`)で前後循環移動、`match {i}/{n}` を表示。
- SEARCH 入力中の `Esc` は取消(NORMAL へ戻し `cmdValue` クリア)。`/` を再度押すと新規検索。

## 8. コマンドライン

`runCommand`(`app.jsx`)の認識コマンド(README L338–347):

| 入力 | 動作 |
|---|---|
| `:export` / `:mermaid` / `:e` | export overlay を開く |
| `:help` / `:h` | help overlay を開く |
| `:clear` | 現レイヤーを空に(`cells={}; arrows=[]`、undo 可) |
| `:55`, `:77` 等 `^(\d)(\d)$` | 座標ジャンプ(接頭辞なし数字も可) |
| `:q` / `:w` / `:wq` | no-op、`changes are kept automatically` |
| `:layer add\|new [name]` | レイヤー追加(§6) |
| `:layer rename\|mv <name>` | リネーム(§6) |
| `:layer del\|rm\|delete` | 削除(§6) |
| 上記以外 | `E: unknown command '{head}'` |

- 空入力は無視。先頭が `^(\d)(\d)$` のときは座標ジャンプを最優先で解決。
- `:layer` でサブコマンド不正は `usage: :layer add|rename|del`。

## 9. undo / redo

- すべての mutation は適用前に `cloneLayers(layers)`(全レイヤーのディープ clone)を
  undo スタックへ push(`pushHistory`)。同時に redo スタックをクリア。
- `u`(`doUndo`): undo から 1 つ pop、現状態を redo へ push、snapshot を適用。空なら `already at oldest`。
- `Cmd/Ctrl+R`(`doRedo`): 逆方向。空なら `already at newest`。
- 最大履歴深さ `MAX_HISTORY = 60`(超過で最古を drop)。本実装ではもっと大きくして良い(README L354)。
- `cloneLayers`: `cells` は各 value を `{...v}`、`arrows` は各要素 `{...a}` で複製。

## 10. Mermaid エクスポート仕様

`exportMermaid(layer, { direction:'TD' })`(`helpers.jsx`、README L356–372):

出力例:

```
flowchart TD
    n51["text content"]
    n55["multi-line<br/>note"]
    n51 --> n55
```

- 1 行目 `flowchart {direction}`(`direction` 既定 `'TD'`、UI は `TD` 固定で呼ぶ)。
- ノード集合 = 付箋のある全升 ∪ 全矢印の from/to 升。
- ノード ID = `n{筋}{段}`、筋・段ともに `1..9`(例 `n55` = 5五。`colToSuji`/`rowToDan`)。
- ラベル = 付箋テキスト、無ければ座標文字列(例 `"5五"`)。
- エスケープ: `"` → `#quot;`、改行 `\n` → `<br/>`。
- **ノードのソート順は `A.row - B.row || A.col - B.col`(row 昇順 → col 昇順、=上→下・
  筋9→筋1)**。安定 diff のため。[^sort]
- 矢印行: `{nFrom} --> {nTo}` を arrows の順に出力。
- 方向は現状 `TD` ハードコード。将来 `:export LR` 検討(README L372、[04 §9](04-implementation-plan.md#9-将来拡張))。

[^sort]: README L371 は「top-to-bottom, left-to-right」と記述。実装 `helpers.jsx` の
比較関数は `A.row - B.row || A.col - B.col`(col 昇順 = 内部左→右 = 筋9→筋1)で、
ソースコメントにも「右-左? meh」と未確定の注記がある。**レビュー決定により実装
(row 昇順 → col 昇順, 筋9→筋1)を正式仕様**とし、README L371 との差をこの脚注で明示する。

## 11. 状態オブジェクト型

README L378–407 の型を転記(`app.jsx` の `useState` 群と一致):

```ts
{
  layers: Layer[],
  activeIdx: number,
  cursor: { col: number, row: number },        // 起動時 {col:4,row:4} = 5五
  mode: 'NORMAL' | 'INSERT' | 'COMMAND' | 'SEARCH',
  editBuffer: string,                          // INSERT 中の textarea 内容
  cmdValue: string,                            // command/search バーの内容
  searchQuery: string,
  searchMatches: string[],                     // セルキー、board 順
  searchIdx: number,                           // searchMatches への index(無ければ -1)
  undoStack: Layer[][],                        // snapshot
  redoStack: Layer[][],
  clipboard: { text: string } | null,
  pendingBuf: string,                          // NORMAL のキーバッファ
  showHelp: boolean,
  showExport: boolean,
  zoom: number,                                // 0.6..1.6 (cell size = 70 * zoom)
  message: string,                             // 一時的な status-bar メッセージ
}

type Layer = {
  id: string,
  name: string,
  cells:  { [key: string]: { text: string } },  // key = "col,row"
  arrows: { fromCol: number, fromRow: number, dir: 'h'|'j'|'k'|'l' }[],
}
```

- `message` は `flashMsg` で設定後 1800ms で自動消去(後続メッセージで上書きされていなければ)。
  起動時の初期値は `'press ? for help'`。
- ズーム定数(`app.jsx`): `BASE_CELL_PX=70`、`ZOOM_MIN=0.6`、`ZOOM_MAX=1.6`、`ZOOM_STEP=0.15`。
  実セル px = `Math.round(BASE_CELL_PX * zoom)`。

### 11. 永続化

プロトタイプは in-memory のみ。本実装は `{ layers, activeIdx }` 全体をディスク永続化
(README L409–414):

- **Web**: `localStorage`(ドキュメント名キー)。
- **Tauri / Electron**: app データディレクトリ内 JSON。**変更ごとに自動保存(debounce ~300ms)**。
- **マルチドキュメント**: 各ボードを `.slate.json` として open。

> 永続化フォーマットは **`.slate.json` で確定**(決定 8、2026-05-20)。
> `.md`+frontmatter 案は不採用(共有は別機能の Mermaid/`.md` 書き出しで担う)。
> [04 §「✅ 確定済みの意思決定」](04-implementation-plan.md#確定済みの意思決定2026-05-20) を参照。

## 12. dev / screenshot hook

プロトタイプが `window` に公開(README L523–537)。**本実装では削除または dev フラグでガード**(MUST)。

| Hook | 用途 |
|---|---|
| `__demoLoad(cells, arrows)` | アクティブレイヤーの cells/arrows を差替え |
| `__setCursor(col, row)` | カーソル移動(0-index) |
| `__setMode(mode)` | モード強制 |
| `__setEditBuffer(text)` | focus editor を事前入力 |
| `__setZoom(z)` | zoom 設定(0.6–1.6) |
| `__setShowHelp(b)` | help overlay トグル |
| `__setShowExport(b)` | export overlay トグル |
| `__resetAll()` | 全状態を既定へリセット |
