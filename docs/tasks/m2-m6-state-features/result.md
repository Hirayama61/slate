# Result — M2〜M6: state層・操作・全機能(タスク #9)

> task-id: m2-m6-state-features / branch: feat/slate-implementation
> plan: ./plan.md / 全M完了
> SSOT: docs/03-functional-spec.md / 04 §3-6 / 一次情報 app.jsx・components.jsx

## 進捗サマリ(全M完了 ✅)

| M | 状態 | コミット | テスト(累計) |
|---|---|---|---|
| M0+M1 基盤 | コミット済 | `11d0e8e` | 58 |
| M2 移動・座標系 | ✅ 完了 | `a008d62` | +16(74) |
| M3 付箋+focus editor | ✅ 完了 | `d249521` | +11(85) |
| M4 矢印+minimap | ✅ 完了 | `335075b` | +8(93) |
| M5 検索/コマンド/undo | ✅ 完了 | `778e127` | +15(108) |
| M6 Mermaid+overlay | ✅ 完了 | `76ca573` | +7(**115**) |

**最終: 9 test files / 115 tests 全 green。`npm run build` 成功。
`npm run dev` HTTP 200。styles diff ゼロ。保護対象無変更。**

## 事前準備(全M共通)

- devDep 追加: `jsdom@^29.1.1` / `@testing-library/react@^16.3.2` /
  `@testing-library/user-event@^14.6.1` / `@testing-library/jest-dom@^6.9.1`。
- `vitest.config.ts`: 既定 `node`(純関数高速)、React 統合テストは
  ファイル冒頭 `// @vitest-environment jsdom` で個別 jsdom 指定。`react()`
  plugin 追加。include を `*.{ts,tsx}` 化。coverage に `src/state/**` 追加。
- vite8(rolldown)/vitest3(内蔵 vite7)の plugin 型衝突再発のため
  `vitest.config.ts` を `tsc -b`(tsconfig.node)型検査対象から除外
  (vitest はランタイムで TS 直接実行、型検査不要・実害なし)。M1 で確認済の
  既知衝突への対処継続。

## M2 — 移動・座標系・キーディスパッチ基盤 ✅

### 実装

- `src/state/freshLayer.ts`: app.jsx L19-26 逐語(id ランダム)。
- `src/state/useSlateState.ts`: app.jsx の 17 useState + stateRef +
  全 mutation primitives(pushHistory/updateActiveLayer/flashMsg/
  moveCursor/jumpCoord/enterInsert/exitInsert/deleteSticky/deleteCell/
  yank/paste/toggleArrow/doUndo/doRedo/cycleLayer/runCommand/runSearch/
  searchStep/dispatch/submitCmd/cancelCmd)を逐語 TS 化。App.tsx は配線のみ。
  - doUndo/doRedo は M0 `popUndo`/`popRedo`(null=空)で展開。空時
    `already at oldest`/`already at newest` を flashMsg(app.jsx 挙動一致)。
  - pushHistory は M0 `pushHistory` を使用(snap=現 layers、超過 shift、
    redo クリア。setUndoStack クロージャ内順序を維持)。
- `src/state/keydispatch.ts`: app.jsx L384-492 onKey を `createKeyHandler`
  に逐語切出し。03 §1.1 優先順位(overlay Esc → overlay 中 return →
  INSERT return → COMMAND/SEARCH Esc → システム → modifier/長さ → buffer
  matcher → reject 単キー再試行)。
  - **IME composition 抑止追加(判断点2-(b)採用)**: `compositionstart`→
    `isComposingRef=true` / `compositionend`→false。`isComposingRef.current
    || e.isComposing` 中は NORMAL バッファ投入をスキップ。これ以外は
    app.jsx 完全逐語。根拠=日本語付箋主体での IME 確定文字列誤発火防止
    (docs/04 §6 リスク表)。コード近傍コメント + 本 result に明示。
- `src/App.tsx`: M1 no-op スタブ → `useSlateState()` 配線。app.jsx
  L508-573 の JSX 構造逐語(countDisplay/hint 含む)。FocusEditor/
  Help/Export 条件描画は M3/M6 で追加。

### 完了基準(CP)

| CP | 結果 |
|---|---|
| `npm run build` | ✅ 成功(tsc -b + vite build) |
| 全テスト green | ✅ 74 passed(既存58 + M2新規16、リグレッションなし) |
| `npm run dev` | ✅ HTTP 200、初期レンダリング M1 同等(01-empty.png 相当) |
| styles diff ゼロ | ✅ 維持(NFR-2) |
| docs/ 等無変更 | ✅ canon docs / design_handoff untracked のまま無変更 |

### M2 統合テスト(16件・jsdom)

初期 state(03 §11)/ 初期 message 永続(下記注)/ flashMsg 1800ms 消去 /
hjkl 境界 / count(3j・pending)/ 移動境界 / JUMP 77・gg・G / 矢印キー→
hjkl+pending クリア / Tab・⇧Tab wrap(単一レイヤ安全)/ zoom +・-・= /
Ctrl+C pending クリア / modifier・多文字キー無視 / composition 抑止
(compositionstart/end・e.isComposing 両方)/ reject→単キー再試行(2件)。

### 残差異・判断記録

- **初期 message `press ? for help`(03 §11 vs 実装)**: app.jsx L54 は
  useState 初期値を直接設定するのみで `flashMsg` を通さない。よって
  1800ms 自動消去タイマは初期メッセージには掛からず**永続**する(消去は
  flashMsg 経由の後続メッセージのみ対象)。03 §11 の「1800ms 自動消去」は
  flashMsg 設定分の仕様で初期値は対象外。SSOT §9 注「実装と食い違う箇所は
  実装を正とし脚注で明示」の原則に従い**実装(app.jsx)を正**とし、テストも
  実装挙動(初期 message 永続 / flashMsg 分は 1800ms 消去)で固定。
  01-empty.png は撮影タイミングで status 右端が空に見えるが、これは撮影差で
  あり実装は起動時 `press ? for help` 表示が正(判断点4 承認どおり 03 §11
  初期値採用、消去挙動のみ実装を正)。
- 手動 CP のキー入力後挙動は headless Chrome 単純スクショでは検証不可
  なため jsdom 統合テスト 16 件で網羅担保(移動・count・jump・システム
  ショートカット・composition・reject 再試行)。初期レンダリングのみ
  スクショで M1 同等を確認。

## M3 — 付箋 + focus editor ✅(`d249521`)

- `src/components/FocusEditor.tsx`: components.jsx L293-330 逐語 TS 化
  (autofocus + caret 末尾 useEffect、Esc/⌘⌃Enter commit、Tab
  preventDefault、backdrop click=commit、editor 内 stopPropagation)。
- `src/App.tsx`: `s.mode==='INSERT' && <FocusEditor/>` を center-pad に配線。
  enterInsert/exitInsert/deleteSticky は M2 で移植済(dispatch INSERT/X 実効)。
- M3 統合テスト 11件(hook: i/a 同一・空 trim 削除・既存読込・x 削除・
  Enter→INSERT / RTL UI: autofocus・caret・Esc/⌘⌃Enter/backdrop commit・
  stopPropagation)。
- CP: build ✅ / 全85 green / styles diff ゼロ / 保護対象無変更。
- 残差異/経緯: RTL `getByPlaceholderText` が日本語 placeholder の全角
  スペース2連を正規化でマッチ失敗 → `container.querySelector` + placeholder
  直接比較に統一。`cleanup()` を afterEach に追加(renderHook/render の
  DOM・リスナ蓄積防止)。実装は app.jsx 逐語で不変。

## M4 — 矢印 + minimap ✅(`335075b`)

- toggleArrow/deleteCell は M2 移植済(03 §5: DIR、境界外 `out of bounds`
  reject、同一 (col,row,dir) トグル splice/push)。dispatch ARROW/DD 実効。
- Board `.arrows-svg`(line + marker#ah)/ Minimap `.mm-svg`・`.mm-cell.cur`
  は M1 実装済 → state arrows/cursor の live 反映を確認。
- M4 統合テスト 8件(zl トグル・全方向・境界外 reject・dd 連動削除・
  arrow undo・Board SVG line/marker・Minimap line・cursor セル)。
- CP: build ✅ / 全93 green / styles diff ゼロ / 保護対象無変更。一発 green。

## M5 — 検索 / コマンド / undo ✅(`778e127`)

- runSearch/searchStep/runCommand/yank/paste/doUndo/doRedo は M2 移植済。
  03 §7 検索(board 順・n/N 循環・no match)、§8 全コマンド+別名
  (add|new / rename|mv / del|rm|delete、:55 / :q,:w,:wq / :clear / unknown、
  最後の1レイヤ削除拒否)、history 純関数 popUndo/popRedo(空時メッセージ)。
- CmdBar COMMAND/SEARCH 入力経路(submitCmd/cancelCmd は mode 依存)を検証。
- M5 統合テスト 15件。
- CP: build ✅ / 全108 green / styles diff ゼロ / 保護対象無変更。
- 経緯: stateRef は render 時更新のため、テストで `setCmdValue` と
  `submitCmd` を同一 act にまとめると submitCmd が古い値を読む(app.jsx も
  CmdBar onChange/onSubmit は別 React イベント)。`: 遷移→値設定→submit`
  を別 act に分ける `runCmd`/`runSearch` ヘルパを導入。実装は app.jsx 逐語。

## M6 — Mermaid + overlay ✅(`76ca573`)

- `src/components/HelpOverlay.tsx`(components.jsx L370-445 逐語、ブランド
  "Slate" 差替、Esc/`?`/backdrop close、window capture リスナ)。
- `src/components/ExportOverlay.tsx`(L448-539 逐語、`window.exportMermaid/
  parseKey/coordStr/DIR` を M0 mermaid/coords import に置換、textarea
  readOnly、preview、グローバル ⌘C コピー + `✓ copied` 1.5s、Esc close)。
- `src/App.tsx`: showHelp/showExport 条件描画を配線(app.jsx L571-572)。
  dispatch HELP / runCommand の export|mermaid|e・help|h は M2/M5 で実効済。
- M6 統合テスト 7件(?/:help 開閉・brand "Slate"・backdrop / :export/
  :mermaid/:e エイリアス・空 preview / **export 出力が exportMermaid
  (03 §10)と一致** / グローバル ⌘C コピー + ✓ copied)。
- CP: build ✅ / 全115 green / styles diff ゼロ / 保護対象無変更 / dev 200。

## 変更ファイル一覧(全M)

| コミット | 主な変更 |
|---|---|
| `11d0e8e` 基盤 | scaffold + src/{key-engine,coords,mermaid,history,styles} + state/{types,index 初版} + components/* + 58テスト + docs/tasks/{scaffold,m1} |
| `a008d62` M2 | +state/{freshLayer,keydispatch,useSlateState}.ts +useSlateState.test.tsx / 変更 state/index.ts・App.tsx・package*.json・vitest.config.ts・tsconfig.node.json / +plan.md |
| `d249521` M3 | +components/FocusEditor.tsx +m3-stickies.test.tsx / 変更 components/index.ts・App.tsx・useSlateState.test.tsx(cleanup) |
| `335075b` M4 | +state/m4-arrows.test.tsx |
| `778e127` M5 | +state/m5-search-cmd-undo.test.tsx |
| `76ca573` M6 | +components/{HelpOverlay,ExportOverlay}.tsx +m6-mermaid-overlay.test.tsx / 変更 components/index.ts・App.tsx |

### 無変更(全工程で検証済)
`src/styles/{tokens,app}.css`(diff ゼロ・NFR-2)/ canon docs(03 等)/
design_handoff_shogi_notes / README.md。

## 残差異・判断記録(まとめ)

1. **初期 message `press ? for help`**: app.jsx L54 は useState 初期値を
   直接設定し flashMsg を通さないため 1800ms 消去対象外=永続。SSOT §9 注
   「実装と食い違う箇所は実装を正」に従い実装挙動で固定(判断点4 承認の
   03 §11 初期値採用 + 消去は flashMsg 分のみ=実装を正)。01-empty.png の
   status 右端が空に見えるのは撮影タイミング差(M1 result 既述と整合)。
2. **IME composition 抑止**: 判断点2-(b) 採用。keydispatch に
   compositionstart/end + `isComposingRef||e.isComposing` ガードを追加。
   これが app.jsx に対する唯一の挙動差分(SSOT 04 §6 リスク対策、根拠を
   コード近傍コメント + 本 result に明示)。それ以外は app.jsx/components.jsx
   完全逐語(NFR-2)。
3. **テスト期待値の自己訂正**(実装は仕様どおり正):
   - `matchBuffer` 系: 2桁は全て JUMP 先行のため純 count pending は 1 桁
     (M2 で訂正、03 §2.1 評価順どおり)。
   - `jumpCoord(7,7)` の flash は `→ 7七`(KANJI_DIGITS[6]、実装正)。
   - mermaid: 矢印 to(5,4)=`coordStr`→`4五`(`n45["4五"]`、03 §10 正)。
   いずれも実装挙動が SSOT 準拠で、テスト側の手計算ミスを訂正。

## 申し送り(スコープ外)

- dev/screenshot hook(03 §12 / app.jsx L351-381)= M8。未移植継続
  (テストは renderHook/RTL の公開 API・DOM で代替し dev hook 非依存)。
- 永続化 `.slate.json`(決定8)/ Tauri 化 = M7/M8。
- ビジュアルリグレッション(04 §5、6スクショ基準)= components 動的化済の
  ため次タスクで実施可。help/export overlay の実ブラウザ目視は jsdom 7件で
  構造担保済だが、04-help.png/05-export.png とのピクセル比較は別タスク推奨。
- `tsconfig.node.json` から `vitest.config.ts` を除外(vite8 rolldown /
  vitest3 内蔵 vite7 の plugin 型衝突回避)。vitest はランタイム TS 実行で
  型検査不要・実害なし。M1 で確認済の既知衝突への継続対処。
- M2-M6 は各M独立コミットで段階レビュー/巻き戻し可能。基盤は M0+M1 を
  `11d0e8e` に集約(中間コミットの単独ビルド可否より最終 HEAD の完全性と
  各M差分の追跡性を優先)。canon docs / design_handoff は親管理のため
  本作業のコミットに含めず untracked のまま。
