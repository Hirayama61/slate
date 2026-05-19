# Result — M7: 永続化(タスク #10)

> task-id: m7-persistence / branch: feat/slate-implementation
> commit: `74bdb2d` feat(state): M7 永続化(.slate.json/localStorage 自動保存)
> SSOT: docs/03-functional-spec.md §11 永続化 / docs/04 §2,§9 /
> README L411-413(`{layers,activeIdx}`)・L256(zoom 永続)

## サマリ

`src/persistence/` に永続化アダプタを実装。抽象 I/F `PersistenceAdapter`
+ Web 既定の localStorage 実装。永続対象は `{ layers, activeIdx, zoom }`。
`useSlateState` を init での load 復元 + 全 mutation 後 debounce ~300ms の
自動保存に配線。破損/範囲外データは既定状態へ安全フォールバック。
M8 で Tauri FS `.slate.json` へ adapter 差し替え可能。

## 着手前の SSOT 判断(実装方針)

SSOT に具体未定だった2点を方針確定して進行:

1. **docKey 具体値**: README「keyed by document name」だが現状単一
   ドキュメント(マルチは 04 §9 将来拡張)。定数キー `slate:doc:default`
   を採用。`load(docKey?)`/`save(state, docKey?)` で docKey 引数化し、
   既定キーを定数化 → マルチドキュメント拡張を阻害しない。
2. **zoom 復元の堅牢性**: 03 §11 zoom 0.6..1.6。復元時 `ZOOM_MIN/MAX`
   クランプ、非数は既定 1。layers 非配列/空・activeIdx 範囲外・
   cell/arrow 構造不正は null → 既定 main 空へフォールバック。

## 実装

| ファイル | 役割 |
|---|---|
| `src/persistence/types.ts` | `PersistedState`({layers,activeIdx,zoom})/ `PersistenceAdapter`(load/save) |
| `src/persistence/localStorageAdapter.ts` | 型安全 deserialize + 検証/フォールバック + クランプ。`DEFAULT_DOC_KEY` |
| `src/persistence/debounce.ts` | `debounce(fn,ms)`(cancel/flush 付き) |
| `src/persistence/index.ts` | re-export |
| `src/state/useSlateState.ts` | init で `adapter.load()` 復元、`[layers,activeIdx,zoom]` 変化で debounced save、unmount で flush |

- 永続化は app.jsx に無い新規機能。根拠(03 §11 / 04 §9 / README 行)を
  `types.ts`・`useSlateState` コード近傍コメントに明記。
- `useSlateState(adapter = createLocalStorageAdapter())` で adapter 注入可
  (テスト・M8 差し替え用)。
- serialize は `{layers,activeIdx,zoom}` のみ抽出(cursor/mode 等は除外)。
- deserialize は全フィールドを型ガードで検証し、1つでも不正なら null。

## CP 結果

| CP | 結果 |
|---|---|
| `npm run build` | ✅ 成功(tsc -b + vite build) |
| 全テスト green | ✅ 133 passed(既存115 + persistence11 + M7統合7、リグレッションなし) |
| `npm run dev` | ✅ HTTP 200 |
| styles diff ゼロ | ✅ 維持(NFR-2) |
| docs/ 等無変更 | ✅ canon docs / design_handoff / README.md 無変更 |

## テスト(計18件)

- `src/persistence/index.test.ts`(11): round-trip / 永続サブセットのみ /
  custom docKey(マルチドキュメント ready)/ 破損(absent・invalid JSON・
  空 layers・非配列・cell/arrow 構造不正)/ activeIdx・zoom クランプ /
  save の quota エラー黙殺 / debounce(遅延・最新引数・flush・cancel)。
  `vi.useFakeTimers()` で debounce 検証、jsdom localStorage 使用。
- `src/state/m7-persistence.test.tsx`(7): init 復元(layers/activeIdx/
  zoom)/ null→既定 / 破損→既定(real adapter)/ debounce ~300ms で1回
  保存・永続サブセット / 連打 coalesce / zoom 変更が reload 後も維持 /
  arrow round-trip。

## 残差異・経緯

- **debounce 設計の修正経緯**: 初版は save useEffect の cleanup で
  `flush()` を呼んだが、`[layers,activeIdx,zoom]` 依存のため mutation 毎に
  前 effect cleanup が即時 flush し**デバウンスが無効化**(各 mutation で
  即保存)されることがテストで判明。flush を unmount 専用 effect に分離し、
  mutation effect は debounced save のみ呼ぶ構造に修正。これにより
  README「auto-save on every mutation (debounced ~300ms)」=連打を1回に
  まとめる挙動を満たす。コード近傍にこの経緯を明記。
- **テスト間 localStorage 汚染の分離**: useSlateState が init で
  `adapter.load()` を呼ぶため、M3-M6 の jsdom テストが前テスト保存データを
  復元して相互汚染(全テスト実行時に10件失敗)。各 state テストの
  beforeEach に `window.localStorage.clear()` を追加して分離(実装は正、
  テスト独立性の補強)。M3-M6 の挙動・実装は不変。
- 初回マウントでも復元値で1回 save が走るが冪等(同値書き込み)で無害。
  README「every mutation」に反しないためスキップ最適化は入れていない。
- app.jsx 挙動は不変(NFR-2)。永続化は SSOT 準拠の純粋な追加機能。

## 変更ファイル一覧(コミット `74bdb2d`)

- 追加: `src/persistence/{types,localStorageAdapter,debounce}.ts`
  `src/persistence/index.test.ts` `src/state/m7-persistence.test.tsx`
- 変更: `src/persistence/index.ts`(re-export)
  `src/state/useSlateState.ts`(load 復元 + debounced save 配線)
  `src/state/{m3-stickies,m4-arrows,m5-search-cmd-undo,m6-mermaid-overlay,
  useSlateState}.test.tsx`(localStorage.clear() 追加)
- 無変更(検証済): `src/styles/{tokens,app}.css`(diff ゼロ)/ canon docs /
  design_handoff_shogi_notes / README.md / 既存純関数モジュール。

## M8 での Tauri FS 差し替えポイント

M8 で `.slate.json`(決定8)へ移行する際の差し替え箇所:

1. **`src/persistence/tauriFsAdapter.ts`** を新規作成し
   `PersistenceAdapter` を実装(`@tauri-apps/plugin-fs` 等で app データ
   ディレクトリの `.slate.json` を read/write)。`PersistedState` 型・
   `debounce` はそのまま再利用。
2. **`useSlateState` の adapter 既定値**を環境判定(Tauri 検出時 Tauri FS、
   それ以外 localStorage)に切替。`useSlateState(adapter)` の注入 I/F は
   不変なのでテストも無改修。
3. **docKey** をファイルパス/ドキュメント名にマップ(マルチドキュメント
   = 04 §9 はこの docKey 引数を実ファイル選択に拡張するだけ)。
4. localStorage 実装・`PersistedState`・検証/フォールバック・debounce は
   Web/Tauri 共通でそのまま流用可(I/F が抽象化済)。

## 申し送り(スコープ外)

- M8: Tauri 化(ネイティブクロム・FS `.slate.json`・dev hook ガード)。
  上記差し替えポイントどおり persistence adapter を追加実装。
- dev/screenshot hook(03 §12)= M8。本タスクでも未移植継続。
- ビジュアルリグレッション(04 §5、6スクショ基準)= 別タスク推奨。
- 初回マウント save スキップ最適化は仕様上不要だが、書き込み頻度が問題に
  なれば「復元値と同一なら save しない」最適化を M8 以降で検討可(任意)。
