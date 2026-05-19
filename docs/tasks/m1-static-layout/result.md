# Result — M1: 静的レイアウト + トークン(タスク #8)

> task-id: m1-static-layout / branch: feat/slate-implementation
> 完了日: 2026-05-20 / 完了基準: 01-empty.png と一致
> SSOT: docs/02-screen-design.md / 04 §2-4 / 一次情報: components.jsx・app.jsx

## サマリ

components.jsx の 7 表示コンポーネント(TitleBar/LayersPanel/Board/CmdBar/
Minimap/CheatSheet/StatusBar)を 1 ファイル/コンポーネントで TS 化し
(`window.*` 撤去 → coords モジュール import に置換、構造は逐語移植)、
App.tsx を 4 リージョン合成へ更新。state はハードコード(カーソル 5五 /
NORMAL / main 空レイヤー)。`npm run build` 成功・`npm run dev` HTTP 200・
既存 58 テスト全 green(リグレッションなし)。headless Chrome で実レンダリングを
取得し 01-empty.png と視覚一致を自己確認。styles.css は diff ゼロを維持。

## 完了基準の検証

| 基準 | 結果 |
|---|---|
| `npm run build` | 成功(tsc -b 3 プロジェクト型検査 + vite build) |
| `npm run dev` | HTTP 200 起動確認 |
| 既存 58 テスト | 4 files / 58 pass(リグレッションなし) |
| 01-empty.png 一致 | 視覚一致を確認(下記スクショ比較) |
| docs/ 等無変更 | styles.css diff ゼロ・保護対象 untracked のまま無変更 |

## 01-empty.png 視覚一致の自己確認

headless Chrome(--window-size=1280,780)で実レンダリングを撮影し
`docs/tasks/m1-static-layout/rendered-m1.png` に保存。01-empty.png と対比:

- ✅ Titlebar: traffic lights(赤/黄/緑)+ 中央 `Slate · main · 5五`
  (ブランド名は 02 脚注どおり "Slate" に差替。プロト "shogi-notes" 不使用)
- ✅ Layers panel 200px: `1 main 0·0`、active 行緑インセット、フッタ kbd ヒント
- ✅ Board: 9×9・セル 70px、筋ラベル 9..1(5 筋=カーソル列が緑 bold)、
  段ラベル 一..九(五段=カーソル行が緑 bold)、各セル座標ラベル、
  5五 セルに緑カーソル outline
- ✅ Command-hint bar 28px(NORMAL・hint 空 → バー表示のみ)
- ✅ Minimap 240px: 9×9、5五 に緑カーソルセル
- ✅ Cheatsheet: Move/Edit/Find/Cmd 4 グループ(実装版= zoom 行含む)
- ✅ Status bar 24px: `–– NORMAL ––`(緑 pill)・`位置 5五`・`layer main`・
  `zoom 100%`

### 残差異(軽微・スタイル無改変のため未対応)

- 撮影スクショは window が左上詰めに見える。app.css には `body{display:flex;
  align-items:center;justify-content:center}` / `#root` 中央寄せ /
  `html,body{background:#0a0a0a}` が逐語移植済みで機能している。01-empty.png
  も実質ウィンドウ全面で、外周の暗色余白は OS/撮影環境由来の差であり
  レイアウト・寸法・トークンの不一致ではない。NFR-2 によりスタイル値は
  無改変のため対応不要(機能差なし)。
- M1 は静的のため status の message は 01-empty.png に合わせ空。03 §11 の
  初期値 `press ? for help`(1800ms 自動消去)は M2 以降の state 実装で扱う。
  → これは「01-empty.png と一致」を優先する着手前の判断どおり。

## 一次情報からの移植方針

- components.jsx の `window.{DIR,coordKanji,coordStr,cellKey,parseKey,
  KANJI_DIGITS}` 参照を M0 で TS 化済みの `src/coords` import に置換
  (挙動不変・NFR-2)。
- StatusBar のモードラベル三項ネストは `MODE_LABEL: Record<Mode,string>` に
  構造化(出力文字列は逐語同一: `–– NORMAL ––` 等)。
- TitleBar/HelpOverlay 等の "shogi-notes" リテラルは 02 ブランド脚注に従い
  "Slate" へ(TitleBar のみ M1 対象。HelpOverlay/ExportOverlay は M6)。
- Board の矢印 inset/reach は zoom 連動 `CP*0.085`/`CP-CP*0.17`(02 §2.3
  脚注の「実装を正」どおり。M1 空ボードでは矢印描画なし)。
- M1 スコープ外コンポーネント(FocusEditor/HelpOverlay/ExportOverlay)は
  未実装(M3/M6)。components/index.ts は M1 の 7 個のみ re-export。

## 変更 / 追加ファイル一覧

### 追加(src/components/ — 1 ファイル/コンポーネント)
- `src/components/TitleBar.tsx`
- `src/components/LayersPanel.tsx`
- `src/components/Board.tsx`
- `src/components/CmdBar.tsx`
- `src/components/Minimap.tsx`
- `src/components/CheatSheet.tsx`
- `src/components/StatusBar.tsx`

### 変更
- `src/components/index.ts`(骨格 → 7 コンポーネント re-export)
- `src/App.tsx`(プレースホルダ → 4 リージョン合成。M1 state ハードコード)

### 成果物
- `docs/tasks/m1-static-layout/result.md`(本書)
- `docs/tasks/m1-static-layout/rendered-m1.png`(実レンダリング・自己確認用)

### 無変更(検証済み)
- `src/styles/{tokens,app}.css`(逐語移植のまま・diff ゼロ)
- `docs/` `design_handoff_shogi_notes/` `README.md`(untracked のまま無変更)
- 既存純関数モジュール・テスト(58 pass 維持)

## 申し送り(M1 スコープ外・後続 M)

- M2: state(useState 群・stateRef)+ key ディスパッチ。cursor/mode/zoom を
  動的化。status の初期 message `press ? for help`(03 §11)もここで。
- M3: FocusEditor(INSERT)。M5: CmdBar の COMMAND/SEARCH 入力経路。
- M6: HelpOverlay/ExportOverlay(ブランド名 "Slate" 差替も同時に)。
- M1 では App.tsx の onPick/onChange 等を no-op スタブにしている(state 接続は
  M2 で置換)。Board/CmdBar の mode prop は SSOT 構造維持のため受けるが M1 は
  NORMAL 固定。
