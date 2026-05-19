# Plan — M2〜M6: state層・操作・全機能(タスク #9)

> task-id: m2-m6-state-features / branch: feat/slate-implementation
> SSOT: docs/03-functional-spec.md(§1.1/§2/§5/§7/§8/§9/§10/§11)/ 04 §3-5
> 一次情報精読済: app.jsx(577行 全体)・components.jsx(M1で読了)
> 既存資産: src/key-engine, coords, mermaid, history(58テストpass)、
>           src/state/types.ts、M1 components 7個

## 0. スコープと前提

M2(移動)→ M3(付箋/focus editor)→ M4(矢印/minimap)→
M5(検索/コマンド/undo)→ M6(Mermaid/help/export overlay)。
一気に実装するが **各 M を独立コミット可能な単位** に分解。挙動は app.jsx /
components.jsx を逐語移植して不変(NFR-2)。styles.css 無改変。dev hook
(03 §12 `__demoLoad` 等)は M8 までスコープ外 → app.jsx L351-381 は移植しない
(後続 M8 で dev フラグガード付き再導入)。

## 1. state 層アーキテクチャ

### 1.1 結論: useState 群 + stateRef パターンを踏襲(useReducer 不採用)

**理由**:
- 一次情報 app.jsx は 17 個の `useState` + 単一 `stateRef.current = {...}`
  で「グローバル `keydown` ハンドラが常に最新 state を見る」設計。挙動不変
  (NFR-2)が最優先のため、この構造を逐語移植するのが最も安全かつレビュー
  容易(app.jsx と 1:1 対応で差分が追える)。
- `useReducer` 化は state 形状・更新タイミング(特に `setUndoStack` 内で
  `setRedoStack`/`setLayers` をネスト呼びする app.jsx L66-75, 203-221 の
  順序依存)を変質させるリスクがあり、挙動不変要件と衝突する。山場の M2-M6
  で再設計の冒険はしない(規約「既存パターンに合わせる」)。
- ただし「2400 行の単一 App.tsx」を避けるため、**ロジックを 1 つのカスタム
  フック `useSlateState()` に集約**(`src/state/useSlateState.ts`)。App.tsx
  はそのフックを呼び JSX を組むだけ。フック内部は app.jsx の構造を保つ。

### 1.2 `src/state/` モジュール構成案

```
src/state/
  types.ts            (既存・03 §11。MAX_HISTORY 等は history が所有)
  constants.ts        BASE_CELL_PX/ZOOM_* (types.ts に既存→ re-export 整理)
  freshLayer.ts       freshLayer(name) — app.jsx L19-26 逐語(id ランダム)
  useSlateState.ts    App の全 state + stateRef + mutation primitives +
                       dispatch + submitCmd/cancelCmd を返すフック
  keydispatch.ts      グローバル keydown ハンドラ本体(純粋寄りに切出し、
                       §2 参照)。useSlateState から useEffect で wire。
  index.ts            re-export
```

> `types.ts` は既に `BASE_CELL_PX/ZOOM_MIN/MAX/STEP` を持つ。`history`
> モジュールが `MAX_HISTORY=60` を所有(M0 既存)。`useSlateState` は
> `history` の `pushHistory/popUndo/popRedo/cloneLayers` を使い、app.jsx の
> インライン履歴ロジックは **M0 純関数に委譲**(再実装しない)。

### 1.3 mutation primitives(04 §3 列挙)の TS 化方針

app.jsx の各 `useCallback` を `useSlateState` 内に同名・同シグネチャで移植:

| primitive | app.jsx 行 | M0 純関数利用 | 備考 |
|---|---|---|---|
| `pushHistory(nextLayers)` | 66-75 | `history.pushHistory` | snap=現 layers、超過 shift、redo クリア |
| `updateActiveLayer(mut)` | 77-82 | `cloneLayers` | clone→mut→pushHistory |
| `flashMsg(m)` | 84-90 | — | setTimeout 1800ms、後勝ち判定そのまま |
| `moveCursor(dir,count)` | 92-104 | `DIR`,`inBounds` | 境界 break |
| `jumpCoord(suji,dan)` | 106-112 | `sujiToCol/danToRow/inBounds` | flashMsg `→ NM` |
| `enterInsert` | 115-121 | `cellKey` | 既存テキスト読込 |
| `exitInsert(commit)` | 123-138 | `updateActiveLayer` | trim 空→delete |
| `deleteSticky`(X) | 141-147 | | flashMsg `sticky deleted` |
| `deleteCell`(DD) | 149-157 | | cells+arrows from 当該升 |
| `yank`(YY) | 159-169 | | clipboard, flashMsg |
| `paste`(P) | 171-179 | | clipboard 空判定 |
| `toggleArrow(dir)` | 182-200 | `DIR`,`inBounds` | 境界 reject, splice/push |
| `doUndo`/`doRedo` | 203-221 | `popUndo`/`popRedo` | null→flashMsg(下記注) |
| `cycleLayer(delta)` | 224-229 | | 剰余 wrap |
| `runCommand(raw)` | 232-288 | `freshLayer`,`cloneLayers` | §8 全コマンド+別名 |
| `runSearch(q)`/`searchStep` | 291-326 | `cellKey/parseKey` | §7 |
| `dispatch(cmd)` | 329-349 | — | switch、cmd 型は key-engine `Command` |
| `submitCmd`/`cancelCmd` | 495-503 | | cmd/search bar |

**doUndo/doRedo の M0 純関数接続(注・要レビュー点 6-1)**: app.jsx は
`setUndoStack` クロージャ内で `setRedoStack`/`setLayers` をネスト呼びし、
空判定で `flashMsg('already at oldest/newest')`。M0 `popUndo/popRedo` は
`null`=空 を返す純関数(plan 承認済み)。`useSlateState` で
`const r = popUndo(undo, redo, layers); if (!r) { flashMsg('already at
oldest'); return } setUndoStack(r.undo); setRedoStack(r.redo);
setLayers(r.layers)` と展開。**挙動(スタック内容・順序・メッセージ)は
app.jsx と完全一致**することをテストで担保(§4)。

## 2. キーディスパッチャ設計(03 §1.1)

### 2.1 実装方針

app.jsx L384-492 の `onKey` を `src/state/keydispatch.ts` の
`createKeyHandler(deps)` として切出し。`deps` = stateRef + 各 primitive +
setter 群。`useSlateState` が `useEffect` で
`window.addEventListener('keydown', handler)` を wire(app.jsx と同一:
capture なし、cleanup あり)。03 §1.1 の優先順位を**逐語**で実装:

1. `Escape` で overlay クローズ(help→export 順、L389-392)
2. overlay 表示中は return(L393)
3. INSERT は return(textarea 所有、L396-399)
4. COMMAND/SEARCH は Esc のみ拾い NORMAL 復帰(L402-408)
5. NORMAL システムショートカット(L412-462、評価順そのまま):
   `Cmd/Ctrl+R`→redo / `Ctrl+C`→pending クリア / `Tab`/`⇧Tab`→cycleLayer /
   `+`or`Shift+=`→zoom in / `-`→zoom out / `=`→zoom 100% /
   矢印キー→hjkl(pending クリア)/ `Enter`→enterInsert
6. 修飾単独 return(L465)、`k.length !== 1` 除外(L470)
7. バッファ matcher(L473-488): `nextBuf=pending+k`→`matchBuffer`→
   done(clear+dispatch)/ pending(setPending)/ reject(clear→単キー
   `matchBuffer(k)` 再試行: done/pending/silently drop)

### 2.2 IME / composition の扱い(04 §6 リスク)

- app.jsx は `k.length !== 1` 除外のみ(L470)。03 §1.1 注も同方針。
- 04 §6 リスク表は「`compositionstart/end` 中はバッファ投入を抑止」を
  **対策として推奨**。app.jsx には composition ハンドラは無い。
  → **判断要(§6-2)**: (a) app.jsx 逐語(`length!==1` のみ、composition
  ガード無し)で挙動完全一致を優先 / (b) 04 §6 推奨に従い
  `compositionstart/end` で `isComposing` フラグを足し打鍵抑止(挙動拡張)。
  **プラン推奨 = (a) 逐語**(NFR-2 挙動不変最優先。`isComposing` 拡張は
  申し送りにし M8 か別タスクで)。レビューで (b) 希望なら指示を。

### 2.3 reject→単キー再試行

app.jsx L481-488 を逐語。`matchBuffer` の reject 時 pending クリア後
`fresh=matchBuffer(k)`、done/pending/drop。M0 key-engine テストで
matchBuffer 単体は検証済み。統合テストで「reject 系列→単キー再試行」の
state 反映を検証(§4)。

## 3. M2→M6 サブステップ分解(独立コミット単位・リスク順)

> リスク順序の考え方: **基盤(state/keydispatch)を最初に厚く**作り、以降は
> その上の薄い差分。最もリスクが高いのは M2(state 全体 + dispatch 骨格 +
> keydown 優先順位)。M3-M6 は primitive 追加と overlay 配線が中心で
> M2 が固まれば段階的・低リスク。

### M2 — 移動・座標系(最大リスク・基盤)
- `freshLayer.ts`、`useSlateState.ts`(全 state + stateRef + 全 primitive
  シグネチャ。中身は M2 該当のみ実装、M3-6 分は stub で `dispatch` の
  switch case を埋めつつ no-op か flashMsg)。
- `keydispatch.ts`(§2.1 の優先順位フル実装。dispatch は M2 コマンドのみ
  実効、他は安全に no-op)。
- M2 実効: `MOVE`/`JUMP`/`JUMP_HOME`/`JUMP_END`、矢印キー、count、
  システムショートカット(Tab/⇧Tab/+/-/=/Cmd・Ctrl+R/Ctrl+C/Esc)、
  status バー座標(M1 StatusBar に live state 接続)。
- App.tsx: M1 の no-op スタブを `useSlateState()` 配線に置換(§5)。
- **完了基準/CP**: `npm run build`+58既存test green。手動: hjkl/矢印移動、
  `3j`/`12k` count、`55`/`gg`/`G` ジャンプ、`Tab` レイヤ循環(レイヤ1個でも
  落ちない)、`+`/`-`/`=` zoom%、status の `位置`/`zoom` 追従、`Ctrl+C`
  pending クリア。M2 統合テスト(§4)green。
- コミット: `feat(state): M2 移動・座標系・キーディスパッチ基盤`

### M3 — 付箋 + focus editor
- `FocusEditor.tsx`(components.jsx L293-330 逐語 TS 化。autofocus +
  caret 末尾 useEffect、Esc/⌘⌃Enter commit、Tab preventDefault、backdrop
  click=commit、stopPropagation)。
- primitive 実装: `enterInsert`/`exitInsert`/`deleteSticky`。dispatch の
  `INSERT`/`X` を実効化。keydown の `Enter`→enterInsert は M2 で配線済み、
  INSERT 中 return も M2 実装済(ここで FocusEditor 側 onKeyDown が commit)。
- App.tsx: `mode==='INSERT' && <FocusEditor .../>` を center-pad に追加。
- **完了基準/CP**: build+test。手動: `i`/`a`/`Enter` で focus editor 起動・
  既存テキスト読込・caret 末尾、`Esc`/`⌘⌃Enter`/backdrop click で commit、
  空 trim→付箋削除、`x` で付箋のみ削除。03 §1.2 全項目。
- コミット: `feat(state): M3 付箋・focus editor`

### M4 — 矢印 + minimap
- primitive: `toggleArrow`(03 §5: DIR、境界外 `out of bounds` reject、
  同一(col,row,dir)トグル splice/push)。dispatch `ARROW` 実効化。
- Board の矢印 SVG は M1 で実装済 → state の arrows が流れる確認のみ。
  Minimap も M1 実装済 → arrows/cursor live 接続確認。
- **完了基準/CP**: build+test。手動: `zh/zj/zk/zl` 矢印トグル、再押下で消去、
  盤端で `out of bounds`、Board SVG と Minimap mm-svg に反映、`dd` で
  当該升発の矢印も消える(deleteCell)。
- コミット: `feat(state): M4 矢印・minimap`
> 注: `dd`=`deleteCell` は arrows も削除するため M4 で `deleteCell` 完成
> (M3 は `deleteSticky`=X のみ)。`yy`/`p`/`dd` は M5 にまたがるので
> deleteCell は M4、yank/paste/clipboard は M5 に置く(機能境界明示)。

### M5 — 検索 / コマンド / undo
- primitive: `runSearch`/`searchStep`(§7)、`runCommand`(§8 全コマンド+
  別名 `add|new`/`rename|mv`/`del|rm|delete`、`:55` 直ジャンプ、`:q/:w/:wq`
  no-op、unknown)、`yank`/`paste`/`deleteCell`(dispatch `YY`/`P`/`DD`)、
  `doUndo`/`doRedo`(M0 `popUndo/popRedo`、§1.3 注)。
- CmdBar の COMMAND/SEARCH 入力経路: M1 CmdBar 実装済 → `submitCmd`/
  `cancelCmd`/`onChange` を live 配線、`/`・`:` で mode 遷移(dispatch
  `SEARCH_MODE`/`CMD_MODE`)、`n`/`N`(`SEARCH_NEXT`)。
- **完了基準/CP**: build+test。手動: `/foo`+Enter 検索・`n`/`N` 循環・
  `no match`、`:layer add x`/`:layer mv y`/`:layer del`(最後の1個拒否)・
  `:clear`・`:55`・`:q`・unknown、`yy`→`p` 複製、`dd`、`u`/`Cmd・Ctrl+R`
  往復、history 深さ 60。M5 統合テスト(§4)green。
- コミット: `feat(state): M5 検索・コマンド・undo/redo`

### M6 — Mermaid + overlay
- `HelpOverlay.tsx`(components.jsx L370-445 逐語、ブランド "Slate" 差替、
  Esc/`?` で close、backdrop click、capture リスナ)。
- `ExportOverlay.tsx`(L448-539 逐語、M0 `exportMermaid` 使用、textarea
  readOnly、preview、グローバル ⌘C コピー+`✓ copied` 1.5s、Esc close)。
- dispatch `HELP` 実効化、`runCommand` の `export|mermaid|e`/`help|h` が
  overlay を開く(M5 で runCommand 実装済→ overlay フラグ接続)。keydown
  の Esc overlay クローズは M2 実装済 → overlay 側リスナと二重 close を
  app.jsx どおり許容(挙動一致)。
- App.tsx: `showHelp && <HelpOverlay/>`、`showExport && <ExportOverlay/>`。
- **完了基準/CP**: build+test。手動: `?`/`:help` で help overlay・Esc/`?`/
  backdrop close、`:export`/`:mermaid`/`:e` で export overlay・⌘C コピー・
  `✓ copied`、付箋/矢印を置いて出力が **03 §10 と一致**(M0 mermaid テスト
  済の出力をそのまま表示)、空レイヤー preview。
- コミット: `feat(state): M6 Mermaid・help/export overlay`

## 4. テスト方針(04 §5 キーディスパッチ統合)

- **要否**: state/keydispatch は React フック + window keydown のため
  **jsdom 必要**。現 vitest は `environment: 'node'`(純関数用)。
  → `vitest.config.ts` に `environmentMatchGlobs` か、state テストファイル
  冒頭 `// @vitest-environment jsdom` で**ファイル単位 jsdom**指定
  (純関数テストは node のまま=高速維持)。devDep に `jsdom` +
  `@testing-library/react`+`@testing-library/user-event` 追加(要レビュー
  §6-3)。M1 components は静的のためテスト追加せず(M1 完了基準は視覚一致で
  充足済)。
- **テスト対象(統合・04 §5「モード遷移・優先順位」)**:
  - `src/state/keydispatch.test.ts`(jsdom): 優先順位(overlay>INSERT>
    COMMAND/SEARCH>システム>buffer)、`Esc` overlay close、`Tab` cycle、
    zoom、矢印キー→hjkl、reject→単キー再試行、count、modifier 単独無視、
    `length!==1` 除外。
  - `src/state/useSlateState.test.ts`(jsdom, renderHook): primitive 単位
    — moveCursor 境界 / jumpCoord / enterInsert↔exitInsert(空 trim 削除)/
    toggleArrow 境界・トグル / yank→paste / deleteCell が arrows 削除 /
    doUndo↔doRedo 往復と空時メッセージ / cycleLayer wrap / runCommand 各
    分岐(別名含む)/ runSearch+searchStep。
  - スナップショット/期待値は app.jsx の挙動を正とする(逐語一致を検証)。
- 各 M 完了時に「既存 58 + その M までの統合テスト」が green を CP に。
- リグレッション: 既存 4 純関数テスト(58)は不変で常時 green を維持。

## 5. M1 no-op スタブの置換方針

M1 App.tsx は `onPick={() => {}}`/`onChange={() => {}}`/`value=""`/
`mode='NORMAL'` 固定/`cursor` 定数。M2 で:
- `const s = useSlateState()` を呼び、`s.layers/activeIdx/cursor/mode/
  zoom/...` を各コンポーネント props へ。
- `LayersPanel onPick={s.setActiveIdx}`、`CmdBar value={s.cmdValue}
  onChange={s.setCmdValue} onSubmit={s.submitCmd} onCancel={s.cancelCmd}
  hint={mode==='NORMAL' ? (pendingBuf?`… ${pendingBuf}`:'') : ''}`、
  `StatusBar` に pending/count/message/zoom live、`Board searchMatches/
  searchIdx` live。app.jsx L515-573 の JSX 構造を逐語踏襲。
- M3 で `FocusEditor`、M6 で `HelpOverlay/ExportOverlay` を条件描画追加
  (各 M のサブステップで漸進。M2 時点で props は live だが該当 primitive
  未実装な dispatch case は安全 no-op → ビルド・既存テストは常に green)。
- M1 components の **props 形状は変更しない**(SSOT 構造維持)。値の供給元を
  定数→フックに差し替えるのみ。M1 視覚一致を壊さない(初期 state は
  cursor=5五/NORMAL/main 空=01-empty.png と同条件。ただし §6-4)。

## 6. 曖昧点 / 要レビュー・判断点

1. **doUndo/doRedo の純関数接続**: §1.3 のとおり M0 `popUndo/popRedo`
   (null=空)を `useSlateState` で展開し、app.jsx と挙動完全一致(順序・
   スタック・flashMsg 文言)をテストで担保。この方針で良いか。
2. **IME/composition(04 §6 リスク vs app.jsx 逐語)**: プラン推奨は
   **app.jsx 逐語**(`k.length!==1` のみ、composition ガード無し=挙動不変
   優先)。04 §6 の `compositionstart/end` 抑止は申し送り(M8/別タスク)。
   (b)今すぐ composition ガードも入れる、を望むなら指示を。
3. **jsdom + Testing Library 追加**: 統合テスト(04 §5)に必要。devDep
   `jsdom`/`@testing-library/react`/`@testing-library/user-event` 追加 +
   vitest をファイル単位 jsdom 化。可否。不可なら keydispatch を純粋関数
   寄りにして node で疑似 KeyboardEvent を流す代替も可(その場合カバレッジ
   は落ちる)。
4. **初期 message `press ? for help`(03 §11)と 01-empty.png 一致**:
   app.jsx L54 初期値は `press ? for help`、1800ms で消去。M1 は静的で
   message="" にし 01-empty.png 一致とした(M1 result 既述)。M2 で
   03 §11 逐語に戻すと**起動直後 1.8s だけ** status に
   `press ? for help` が出る(01-empty.png は撮影が消去後)。
   → プラン推奨: **03 §11 逐語(`press ? for help` + 1800ms 消去)を採用**
   (03 が正準・SSOT 優先。01-empty.png との差は「撮影タイミング差」で
   レイアウト不一致ではない)。M1 の暫定 "" は M2 で 03 §11 へ更新と
   result に明記。これで良いか(M1 完了基準の解釈確認)。
5. **dev hook(03 §12 / app.jsx L351-381)**: 今回スコープ外(M8)。
   `useSlateState` に `__demoLoad` 等は**移植しない**。テストはフックの
   公開 API を直接叩く(`renderHook` の result)で代替し dev hook 非依存。
   この切り分けで良いか。
6. **`flashMsg` の setTimeout とテスト**: 1800ms タイマは
   `vi.useFakeTimers()` で制御。実装は app.jsx 逐語(後勝ち判定)。

## 7. 作業ステップ順序(全体)

0. (レビュー後)判断点 1-6 の回答反映。必要なら devDep 追加 + vitest
   jsdom 設定(§4)。
1. **M2**: freshLayer/useSlateState(全 state+stateRef+primitive 雛形)/
   keydispatch(優先順位フル)→ App.tsx 配線 → M2 統合テスト → build/test
   /手動 CP → コミット。
2. **M3**: FocusEditor + enterInsert/exitInsert/deleteSticky →
   App 条件描画 → テスト → CP → コミット。
3. **M4**: toggleArrow + deleteCell → Board/Minimap 接続確認 → テスト →
   CP → コミット。
4. **M5**: runSearch/searchStep/runCommand/yank/paste/doUndo/doRedo +
   CmdBar 配線 → テスト → CP → コミット。
5. **M6**: HelpOverlay/ExportOverlay(ブランド Slate)+ dispatch HELP/
   export 配線 → テスト → 03 §10 出力一致確認 → CP → コミット。
6. M2-M6 result.md(成果物・各 M CP 結果・テスト件数・残差異・申し送り)。

> 各 M 末で `npm run build` + 全テスト green + 手動 CP を満たさなければ
> 次 M に進まない(リグレッション早期検知)。各 M は独立コミットで
> 親が段階レビュー/巻き戻し可能。

## 申し送り(スコープ外・記録のみ)

- dev/screenshot hook(03 §12)= M8(dev フラグガード付き再導入)。
- Tauri 化・persistence(`.slate.json`)= M7/M8。
- composition/IME 抑止強化(04 §6 推奨 b 案)= 採否はレビュー判断、
  未採用なら M8 か専用タスク。
- ビジュアルリグレッション(04 §5)= components 動的化後の別タスク。
- M1 で未実装の overlay 3種のうち FocusEditor=M3 / Help・Export=M6 で
  本プランがカバー。EditTextarea_unused(components.jsx L332)は移植不要。
