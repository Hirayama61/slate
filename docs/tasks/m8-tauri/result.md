# Result — M8 Tauri 化(タスク #11)

> task-id: m8-tauri / branch: feat/slate-implementation
> commit: `d036dcd` feat(state): M8 Tauri 化(ネイティブクロム・FS永続化・dev hookガード)
> SSOT: docs/04 §1 決定7 Tauri 確定・§4 M8 / docs/03 §12 dev hook /
> README L42-49 ネイティブクロム
> 環境: Rust 1.95.0 / Cargo 1.95.0(mise shims 経由)、Tauri 2.11.2 /
> tauri-plugin-fs 2.5.1 / @tauri-apps/cli 2.11.2 / api 2.11.0 / plugin-fs 2.5.1

## サマリ

`src-tauri/` を生成して Tauri 2 シェルを既存 Vite/React/TS フロントに重ね、
**3 つの M8 完了基準を達成**:

1. **ネイティブクロム**: `titleBarStyle: "Overlay"` + `hiddenTitle: true` +
   `backgroundColor: "#1f2120"`(`--bg1`)で OS native traffic lights を維持
   しつつダーク tinting(README L46 `hiddenInset` 相当 / 02 §4 トークン)。
   React 側 TitleBar は Tauri 環境で faux traffic lights を非描画に切替。
2. **FS 永続化**: `tauri-plugin-fs` + `BaseDirectory.AppData` で
   `.slate.json`(SSOT decision 8 リテラル準拠)に保存。capabilities で
   read/write を **`$APPDATA/.slate.json` 単一ファイルにスコープ厳格化**
   (最小権限)。`PersistenceAdapter` を async に拡張し
   `createDefaultAdapter` が `__TAURI_INTERNALS__` を runtime 検出して
   Tauri/Web を切替(同一バンドルで両環境動作)。
3. **dev hook ガード**(03 §12 MUST): app.jsx L351-381 の 8 hook を
   `useSlateState` 内に再導入。`if (!import.meta.env.DEV) return` で
   production 時に dead code 化、tree-shake テストで dist に hook 名
   ゼロを担保。

## CP 結果(自動)

| CP | 結果 |
|---|---|
| `npm run build` | ✅ 成功(tsc -b + vite build) |
| 全テスト green | ✅ **146 passed**(既存 133 + M8 追加 13、リグレッションなし) |
| `npm run tauri build` | ✅ Rust release ビルド成功(1m 15s、初回)→ `.app` 生成。`Slate.app` at `src-tauri/target/release/bundle/macos/`(`CFBundleIdentifier=app.slate.desktop`、`CFBundleName=Slate`、`CFBundleExecutable=slate` を Info.plist で確認) |
| `npm run dev` HTTP 200 | ✅ Web 単独動作継続 |
| dev hook tree-shake | ✅ **dist/assets/*.js に `__demoLoad`/`__setCursor`/`__setMode`/`__setEditBuffer`/`__setZoom`/`__setShowHelp`/`__setShowExport`/`__resetAll` の 8 hook 名 0 件 を自動 assertion**(03 §12 MUST 達成) |
| styles.css diff ゼロ | ✅ 維持(NFR-2) |
| 保護対象無変更 | ✅ canon docs / design_handoff / README.md 無変更 |

## tree-shake 検証結果(自動テスト)

`src/state/m8-tree-shake.test.ts` が `dist/assets/*.js` を読み、
8 つの dev hook 名すべてについて `expect(src.includes(name)).toBe(false)`
を assertion。**8/8 件 green**(production バンドルから完全に除去)。

- ガード手段: `if (!import.meta.env.DEV) return` を useEffect 本体先頭に
  配置。Vite/Rollup が `import.meta.env.DEV` を build 時に static replace
  → `if (!false) return` → 残コードを dead code として削除。
- React フックルール準拠: useEffect 自体は常に呼び、effect 本体内で DEV
  判定する形(条件付き useEffect 呼出を回避)。

## テスト件数の内訳

| カテゴリ | 件数 |
|---|---|
| 純関数(key-engine/coords/mermaid/history) | 58 |
| persistence ユニット(localStorageAdapter/debounce) | 11 |
| M2-M6 統合(useSlateState/m3-m6) | 57 |
| M7 統合(load/save/debounce/zoom round-trip) | 7 |
| **M8 追加**: createDefaultAdapter 環境判定 | **2** |
| **M8 追加**: dev hook 公開・unmount・mutation | **3** |
| **M8 追加**: production tree-shake(8 hook × ファイル) | **8** |
| **合計** | **146** |

## 手動 CP チェックリスト(ユーザー実機確認用)

`npm run tauri build` で生成された `.app` を実機で起動し、以下を確認:

```
open src-tauri/target/release/bundle/macos/Slate.app
```

- [ ] **ウィンドウクロム**: macOS native traffic lights(赤/黄/緑、左上)が
      OS 標準スタイルで表示される。プロトタイプの faux dots は重複描画
      されない(TitleBar 内 `.tl-lights` は非描画)。
- [ ] **タイトルバー**: 中央テキストが `Slate · main · 5五`(初期状態)。
      タイトルバー背景が `#1f2120`(`--bg1`)のダーク tinting。
- [ ] **初期状態**: モードピル `–– NORMAL ––`(緑)、位置 `5五`、layer `main`、
      zoom `100%`、右端メッセージ `press ? for help`。
- [ ] **キー操作**: `h/j/k/l` 移動、`55` で 5五 へ JUMP、`i` で INSERT(focus
      editor が中央に出る、autofocus)、Esc で commit、`x` で削除、
      `z + h/j/k/l` で矢印トグル、`?` で help overlay 開閉、`:export` で
      mermaid overlay。
- [ ] **FS 永続化 round-trip**:
      1. 付箋を 5五 に作成(例: `i` → `hello` → Esc)。
      2. 矢印を追加(`zl`)。
      3. zoom を変更(`+` 数回)。
      4. ウィンドウを閉じる(⌘Q または traffic light の赤)。
      5. 再度 `open Slate.app` で起動。
      6. **付箋テキスト・矢印・zoom が復元されている**ことを確認。
      7. 保存先確認: `ls ~/Library/Application\ Support/app.slate.desktop/.slate.json`
         (※ identifier ベースのディレクトリに `.slate.json` がある)。
- [ ] **dev hook 不在**: アプリ起動中に DevTools を開けない(本番ビルドで
      は WebView の右クリックメニュー無効が既定)が、念のため上記
      tree-shake テストで自動担保済み。
- [ ] **キーイベント横取り**: `Cmd+R`(redo)が「ページリロード」ではなく
      アプリの redo として動作(WebView でブラウザ既定キー競合がない)。
- [ ] **ウィンドウ操作**: 左上 traffic light のグリーン丸でフルスクリーン、
      ウィンドウサイズを min 960×600 まで縮められること、resize 可。

## 残差異・経緯記録

### tauri build 中の DMG バンドリング警告(スコープ外)

- `tauri build` 終盤に `bundle_dmg.sh` が `failed to run` エラーで終了
  (DMG パッケージング失敗)。これは Tauri 既知の macOS shell script 依存
  の問題で、**`.app` 本体は正常生成済み**(verified via `Info.plist` の
  identifier/name/executable)。M8 完了基準「ネイティブクロム+FS永続化+
  dev hook ガード」はすべて `.app` の挙動で達成。DMG は配布用追加成果物で
  スコープ外。申し送りに記録。

### PersistenceAdapter async 化の波及

- `load` を `Promise<...>` 戻り値に拡張(plugin-fs が async only)。
  `useSlateState` の init を `useRef(load()).current` 同期復元から
  `useEffect` 非同期復元に変更。
- 競合対策: 起動直後 既定値で初期 render → load Promise resolve 前に
  既定値が auto-save で書き戻されると永続データを破壊する。**`restoredRef`
  ガード**(load 完了まで save effect を no-op)で防止。
- 既存 M7 統合テスト 7 件は同期前提だったため、`flushRestore` ヘルパ
  (`act(async () => { await Promise.resolve() })`)で microtask を 1
  ティック流して async 復元完了を待つ形に修正。各 it を async 化。
- persistence ユニットテストも全 `load()` 呼出を `await` 付きに更新。

### Cargo.toml の linter 自動正規化

- `tauri = { version = "2.11.2" }` → `tauri = { version = "2.11.2",
  features = [] }`、`tauri-build` も同様に linter が `features = []` を
  追加。Tauri の慣例どおりで挙動影響なし、そのまま維持。

## 変更ファイル一覧(コミット `d036dcd` 全 38 ファイル)

### 追加(src-tauri/、26 ファイル)
- `src-tauri/tauri.conf.json`(M8 仕様: titleBarStyle Overlay 等)
- `src-tauri/Cargo.toml`(slate / `tauri-plugin-fs = "2"` 追加)
- `src-tauri/Cargo.lock`
- `src-tauri/build.rs`
- `src-tauri/src/main.rs`(`slate_lib::run()`)
- `src-tauri/src/lib.rs`(`.plugin(tauri_plugin_fs::init())`)
- `src-tauri/capabilities/default.json`($APPDATA/.slate.json スコープ厳格化)
- `src-tauri/.gitignore`
- `src-tauri/icons/*`(Tauri 既定 16 ファイル)

### 追加(src 配下、4 ファイル)
- `src/persistence/tauriFsAdapter.ts`
- `src/persistence/createDefaultAdapter.test.ts`
- `src/state/m8-dev-hook.test.tsx`
- `src/state/m8-tree-shake.test.ts`

### 変更(8 ファイル)
- `package.json` / `package-lock.json`(tauri devDep + dep、scripts)
- `.gitignore`(`src-tauri/target/`、`src-tauri/gen/schemas/`)
- `src/persistence/types.ts`(load を Promise 戻り値、save も Promise 許容)
- `src/persistence/localStorageAdapter.ts`(load を async に)
- `src/persistence/index.ts`(`createDefaultAdapter` 追加、re-export 拡張)
- `src/persistence/index.test.ts`(全 load 呼出を `await` 化)
- `src/state/useSlateState.ts`(async 復元 + restoredRef ガード + dev hook 再導入 +
  `createDefaultAdapter` 既定)
- `src/state/m7-persistence.test.tsx`(`flushRestore` ヘルパ追加)
- `src/components/TitleBar.tsx`(Tauri 環境で faux lights 非描画)

### 無変更(検証済)
- `src/styles/{tokens,app}.css`(diff ゼロ / NFR-2)
- canon docs(03/04 等)
- `design_handoff_shogi_notes/` / `README.md`
- 既存純関数モジュール

## M8 開発フロー(運用注記)

### PATH 注入(MUST)

mise shims は非インタラクティブ Bash で自動 PATH 注入されないため、
**cargo/rustc/tauri を呼ぶ全 Bash 呼出で先頭に下記を必ず付ける**:

```bash
export PATH="$HOME/.local/share/mise/shims:$PATH"
```

### コマンド早見

| 用途 | コマンド |
|---|---|
| Web dev | `npm run dev` |
| Web build | `npm run build` |
| 全テスト | `npm test` |
| Tauri dev | `export PATH="$HOME/.local/share/mise/shims:$PATH" && npm run tauri:dev` |
| Tauri build | `export PATH="$HOME/.local/share/mise/shims:$PATH" && npm run tauri:build` |
| .app 起動 | `open src-tauri/target/release/bundle/macos/Slate.app` |

### 初回 Tauri build の時間

- 初回: 数分〜10分(Cargo の依存 crate 数百個コンパイル)。本タスクでは
  約 1m 15s(release profile、Rust 1.95.0 / Apple Silicon)で完了。
- 2 回目以降: target キャッシュ有効化により数秒〜数十秒。
- `src-tauri/target/`(数百 MB)は `.gitignore` 済。

## 申し送り(スコープ外)

### M8 で扱わなかった項目

- **DMG パッケージング失敗**: `bundle_dmg.sh` の shell script 依存問題。
  配布時に DMG/PKG が必要なら別タスクで `create-dmg` 等の代替ツールに
  切り替え検討。`.app` は生成済みで開発・検証には十分。
- **コード署名 / 公証**(Apple Developer ID): 配布時必須、別タスク。
- **原子的書換**(temp+rename): 現状は単純 write、parse 側の検証で
  破損時フォールバックは効くが電源断耐性は限定的(04 §9 永続化堅牢化)。
- **マルチドキュメント**(04 §9): docKey 引数化済で I/F は対応可能、
  UI(ファイルピッカ / 最近のドキュメント等)と FS パス展開は未実装。
- **persistence の deserialize 重複コード**: `localStorageAdapter` と
  `tauriFsAdapter` で `parse*` 系のロジックが重複。両者で同じ検証
  ロジックを使う `src/persistence/parse.ts` への共通化は重複排除タスク
  として別建て推奨(M8 では差分最小を優先)。
- **ウィンドウ位置/サイズの永続化**: 起動時ウィンドウ位置記憶は未実装。
- **Linux / Windows ビルド**: 未検証(macOS のみ)。
- **dev tools 制御**: production WebView の右クリックメニュー / DevTools
  キーバインドは Tauri 既定で無効化される想定。明示的な無効化設定は
  必要に応じて追加。
- **ビジュアルリグレッション**(04 §5、6 スクショ基準): 別タスク推奨。
  M1 の rendered-m1.png 自己確認は実施済、全 6 状態比較は未実施。
- **dev hook の `import.meta.env.DEV` 経路は vitest 既定で常に DEV=true**。
  production 経路の tree-shake は build output 検査(tree-shake テスト)で
  別途担保し、vitest 内で「DEV=false 時に hook 非公開」を直接検証する
  には別実行モード(`vite build` 後の bundle execution)が必要なため
  build-output 検査で代替している。

### M0-M8 完走状況

`feat/slate-implementation` ブランチ上で M0(基盤)→ M1(static) →
M2-M6(機能)→ M7(永続化) → M8(Tauri 化)を独立コミットで完走。
**全 146 テスト green、styles.css 逐語移植(diff ゼロ)維持、
保護対象(docs/canon、design_handoff、README.md)無変更**。
