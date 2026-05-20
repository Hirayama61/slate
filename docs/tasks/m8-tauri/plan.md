# Plan — M8 Tauri 化(タスク #11)

> task-id: m8-tauri / branch: feat/slate-implementation
> SSOT: docs/04 §1(決定7 Tauri 確定)・§4 M8 / docs/03 §12 dev hook /
> README L42-49(Window chrome=hiddenInset・ダーク tinting)
> 環境: Rust 1.95.0 / Cargo 1.95.0(mise shims 経由)
> 既存資産: M7 で `PersistenceAdapter` 抽象 I/F + `useSlateState(adapter)`
>           注入済、133テスト green、styles diff ゼロ

## 0. 着手前の SSOT 確認

- **決定 7 = Tauri**(04 §1、2026-05-20 確定)、**決定 8 = `.slate.json`**(M7
  で localStorage 実装済 → 本タスクで FS 実装に切替)。
- README L46: 「`titleBarStyle: "hiddenInset"` 相当 + dark titlebar tinting
  (matches the panel color)」。Tauri 2 対応キーは `titleBarStyle: "overlay"`
  (native traffic lights を維持しつつタイトルバーを overlay)。
- 03 §12 dev hook: 「**本実装では削除または dev フラグでガード**(MUST)」。
  app.jsx L351-381 の 8 hook 全てが対象。
- M8 完了基準(04 §4): **ネイティブクロム・FS永続化・dev hookガード**。

## 1. Tauri 導入手段とバージョン方針

### 採用構成

- **`@tauri-apps/cli` 2.11.1**(2026-05 時点最新安定)を npm devDep に追加。
- **`@tauri-apps/api` ^2**(JS 側コア API)、**`@tauri-apps/plugin-fs` ^2**
  (FS プラグイン、`writeTextFile`/`readTextFile`+`BaseDirectory.AppData`)
  を dependencies へ追加。
- **Rust 側 Cargo 依存**(`src-tauri/Cargo.toml`):
  - `tauri = "2"`(macOS では `default-features = false` で `tray-icon` を
    切る等の調整は今回不要、既定でビルド可)
  - `tauri-plugin-fs = "2"`
  - `serde`/`serde_json`(Tauri テンプレ既定)
- **生成手段**: `npm install -D @tauri-apps/cli@^2` →
  `npx tauri init`(対話で productName/identifier/devUrl/frontendDist/
  beforeDevCommand/beforeBuildCommand を入力 → 既存 Vite プロジェクトを
  壊さず `src-tauri/` だけ追加)。対話入力は scripted な回答で固定:
  - app name: `Slate`、window title: `Slate`、frontendDist: `../dist`、
    devUrl: `http://localhost:5173`、beforeDevCommand: `npm run dev`、
    beforeBuildCommand: `npm run build`、package.json は使用済を選択。
- **mise PATH 注入**: 全 cargo/tauri/rustc 呼び出しに
  `export PATH="$HOME/.local/share/mise/shims:$PATH"` を先頭で付ける
  (ユーザー指示)。result とコード周辺(scripts/コメント)に明記。

### 不採用 / 保留

- `create-tauri-app` 一括生成は採らない(既存 Vite/React/TS scaffold を
  上書きしないため `tauri init` を選択)。
- `tauri-plugin-store` 等の高レベル KV プラグインは採らない。M7 の
  `PersistedState` JSON 構造をそのまま FS に書く方が adapter I/F と整合し、
  decision 8(`.slate.json`)とも一致。

## 2. `tauri.conf.json` の主要設定方針

```jsonc
{
  "productName": "Slate",
  "version": "0.0.0",
  "identifier": "app.slate.desktop",
  "build": {
    "beforeDevCommand": "npm run dev",
    "beforeBuildCommand": "npm run build",
    "devUrl": "http://localhost:5173",
    "frontendDist": "../dist"
  },
  "app": {
    "windows": [{
      "title": "Slate",
      "width": 1280,
      "height": 780,
      "minWidth": 960,
      "minHeight": 600,
      "titleBarStyle": "Overlay",
      "hiddenTitle": true,
      "backgroundColor": "#1f2120"
    }],
    "security": { "csp": null }
  }
}
```

- `identifier`: 候補 `app.slate.desktop`(README/02 のブランド "Slate" に
  整合、reverse-DNS 形式、ASCII)。**要レビュー点 §7-1**: 別案
  `com.slate.app` / `dev.slate.app`。最終確定は親判断 / レビュー時に。
- `titleBarStyle: "Overlay"`: README L46 の `hiddenInset` 相当(Tauri 2
  名称差異)。macOS native traffic lights を残しつつクロムを overlay。
- `hiddenTitle: true`: 中央タイトルテキストは React 側 TitleBar
  (`Slate · {layer} · {coord}`)が描画するため OS タイトルは隠す。
- `backgroundColor: "#1f2120"` = `--bg1`(02 §4 トークン)。README L46
  「keep the dark titlebar tinting that matches the panel color」準拠。
- `security.csp: null`: 開発簡易化(将来 production 強化は別タスク)。
- ウィンドウサイズ 1280×780(02 §1)、Resize 可(プロトタイプ固定からの
  本実装許容、04 §9「ウィンドウリサイズ対応」)。最小サイズはレイアウト
  破綻防止に控えめに設定。

### Rust 側エントリ(`src-tauri/src/lib.rs`)

```rust
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_fs::init())
    .run(tauri::generate_context!())
    .expect("error while running tauri application")
}
```

`src-tauri/src/main.rs` は `slate_lib::run()` を呼ぶ既定形(tauri init 生成
コードをそのまま使用、不要な command 登録はしない)。

### capabilities(`src-tauri/capabilities/default.json`)

```jsonc
{
  "identifier": "default",
  "description": "Default permissions for the Slate window",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "fs:default",
    { "identifier": "fs:allow-write-text-file", "allow": [{ "path": "$APPDATA/slate.json" }] },
    { "identifier": "fs:allow-read-text-file",  "allow": [{ "path": "$APPDATA/slate.json" }] }
  ]
}
```

- 書き込み対象を `$APPDATA/slate.json` 単一ファイルに**スコープ厳格化**
  (任意の FS 書き込みは許可しない、セキュリティ最小権限)。
- 単一ドキュメント前提(04 §9 マルチドキュメントは将来拡張)。M7 の
  docKey 引数化はそのまま温存し、本タスクでは単一パスを既定にする。

## 3. FS Tauri 実装(`src/persistence/tauriFsAdapter.ts`)

### API 選択

- **`@tauri-apps/plugin-fs`** の `readTextFile`/`writeTextFile` +
  `BaseDirectory.AppData`(`$APPDATA`)。
- ファイル名: `slate.json`(decision 8 の `.slate.json` 拡張子方針に整合。
  Tauri の AppData 下に置くので隠しファイル扱いは不要、`slate.json` で可)。
  → **要レビュー点 §7-2**: ファイル名を `.slate.json`(先頭ドット)に
  するか `slate.json` にするか。README/04 表記は `.slate.json` だが
  AppData ディレクトリ内では一般的に `slate.json`(ドット無し)。**プラン
  推奨 = `slate.json`**(隠しファイル扱い不要、OS ファイラ閲覧容易)。
  decision 8 の "`.slate.json`" は将来マルチドキュメント時の**ファイル
  形式名**として解釈(`*.slate.json` 拡張子規約)し、単一ドキュメント
  AppData 内では `slate.json` を使う。

### 実装スケッチ(plan のみ・実装はしない)

```ts
// src/persistence/tauriFsAdapter.ts
import { BaseDirectory, readTextFile, writeTextFile, exists }
  from '@tauri-apps/plugin-fs'
import type { PersistedState, PersistenceAdapter } from './types'

const FILE = 'slate.json'

// 注: plugin-fs は async API のため load/save の I/F を拡張する必要がある。
// → §3.1 アダプタ I/F の async 化を参照。
```

### 3.1 アダプタ I/F の async 化(必須変更)

- M7 の `PersistenceAdapter` は同期(`load(): PersistedState|null` /
  `save(state): void`)。localStorage は同期 API なのでこれで足りた。
- Tauri plugin-fs は **async only**(`readTextFile` は Promise)。
  → I/F を `load(): Promise<PersistedState|null>` / `save(state):
  Promise<void> | void` に**拡張**する必要あり。
- **影響範囲**(挙動不変 / NFR-2 を維持):
  - `localStorageAdapter`: `load` を `async` 化(中身は同期だが Promise
    を返す)、`save` は同期のままで問題なし(Promise を期待しないと
    戻り値 void)。または両者の戻り値を `PromiseLike` 互換にする。
  - `useSlateState`: 現在 `const restored = useRef(adapter.load()).current`
    で同期復元。→ **初期化を 2 段階に**: (a) 起動直後は既定 main 空 +
    zoom=1 で render、(b) `useEffect` で `await adapter.load()` し、
    返り値が非 null なら `setLayers/setActiveIdx/setZoom` で復元。
    既定描画 → 復元差替の 1 フレームちらつきが起きうるが、Tauri 起動の
    ローディング時間内で人間視認前の遷移。許容と判断(レビュー点 §7-3)。
  - debounced save は `Promise<void>` 戻りでも fire-and-forget で同じ。
    write エラーは黙殺(M7 と同方針=ベストエフォート)。

### 3.2 原子的書き換え

- 初期実装は plugin-fs の `writeTextFile` 直接書き込み(非原子)。
- **要レビュー点 §7-4**: 原子的書き換え(temp+rename)を入れるか。
  Tauri plugin-fs に rename(`rename`/`copyFile`)は有る。電源断・
  クラッシュ耐性が必要なら temp 書き→rename へ。**プラン推奨 = 初期は
  単純 write**(debounce 300ms で1ファイル小サイズ、JSON 破損時は
  M7 deserialize の検証で null→既定フォールバックが効く)。原子的書換は
  将来タスク(`docs/04 §9` 永続化堅牢化として記録)。

### 3.3 環境判定 / adapter 選択

`src/persistence/index.ts` に factory を追加:

```ts
// Tauri 環境(window.__TAURI__ 検出)では FS adapter、それ以外は localStorage。
// import.meta.env で固定スイッチするより runtime 検出が安全
// (同じビルド成果物を Web/Tauri 両用できる、Tauri shell に dist を載せる構成)。
export function createDefaultAdapter(): PersistenceAdapter {
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
    return createTauriFsAdapter()
  }
  return createLocalStorageAdapter()
}
```

`useSlateState` の引数既定値を `createDefaultAdapter()` に変更。
テストは fakeAdapter を注入する既存設計のまま無改修。

## 4. dev hook 再導入方針(03 §12)

### 配置と公開条件

- 配置: **`useSlateState` 内の useEffect**(app.jsx L351-381 と同位置)。
  内部 state setter(`setLayers`/`setCursor`/`setMode`/`setEditBuffer`/
  `setZoom`/`setShowHelp`/`setShowExport`/`setPendingBuf`/`setCmdValue`/
  `setSearchMatches`/`setSearchIdx`/`setSearchQuery`/`setUndoStack`/
  `setRedoStack`/`setMessage`)へのアクセスが必要なため、フック内が最適。
- ガード条件: **`import.meta.env.DEV`**(Vite の dev フラグ)。
  - `npm run dev` / `npm run tauri dev` = DEV=true → window に hook 公開。
  - `npm run build` / `npm run tauri build` = DEV=false →
    **if 文ごと dead code として tree-shake 除去**(Vite/Rollup は
    `import.meta.env.DEV` を静的に置換し、`if (false) {...}` は最終
    バンドルから削除される)。
- 03 §12 「削除または dev フラグでガード(MUST)」を満たす。app.jsx と
  同じ振る舞いを DEV のみで提供、本番ビルドからは完全排除。

### 公開する 8 hook(app.jsx L351-381 逐語)

```ts
if (import.meta.env.DEV) {
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>
    w.__demoLoad = (cells, arrows) => { ... }     // cloneLayers→cells/arrows 差替
    w.__setCursor = (col, row) => setCursor({col,row})
    w.__setMode = (m) => setMode(m)
    w.__setEditBuffer = (t) => setEditBuffer(t)
    w.__setZoom = (z) => setZoom(z)
    w.__setShowHelp = (v) => setShowHelp(!!v)
    w.__setShowExport = (v) => setShowExport(!!v)
    w.__resetAll = () => { ... }
    return () => { delete w.__demoLoad; ...; }    // unmount で削除
  }, [])
}
```

- React hooks ルール(`if` 内で useEffect 呼出)違反を避けるため、
  実装は **常に useEffect を呼び、effect 本体内で DEV 判定**する形に
  する(`useEffect(() => { if (!import.meta.env.DEV) return; ...; })`)。
  これでも production ではビルド時定数置換により effect 本体が空になり
  dead code 除去。
- 型は `window` を緩いインデックスシグネチャでキャスト。dev 専用なので
  `any` 相当でも production には残らない。

### tree-shake 確認方法(M8 検証で実施)

- `npm run build` 後 `dist/assets/*.js` を grep して `__demoLoad`/
  `__setCursor`/`__resetAll` 等の hook 名が**含まれないこと**を確認。
- 同 `npm run dev` 起動中に DevTools コンソールで `window.__demoLoad`
  が定義されることを確認(または jsdom テストで `import.meta.env.DEV`
  時のみ window に hook が生えることを検証)。

## 5. 開発フロー / npm scripts

`package.json` の scripts に追加:

```json
{
  "scripts": {
    "tauri": "tauri",
    "tauri:dev": "tauri dev",
    "tauri:build": "tauri build"
  }
}
```

- `tauri:dev`: `tauri.conf.json.build.beforeDevCommand=npm run dev` が走り
  Vite dev サーバ起動 →`devUrl` を Tauri WebView に load。HMR 有効。
- `tauri:build`: `beforeBuildCommand=npm run build` で dist 生成 →
  Rust が `frontendDist=../dist` を埋め込んでネイティブ .app を作成。
- **PATH 注入の運用**: README / `docs/tasks/m8-tauri/result.md` に
  「Tauri 系コマンド実行前に `export PATH="$HOME/.local/share/mise/
  shims:$PATH"` を必ず付ける」旨を明記。`package.json` scripts では
  PATH 注入を入れない(shell init に依存しないクリーンな状態を保つ)。

## 6. 検証戦略(CP)

### 必須 CP(全部達成で M8 完了)

| CP | 検証方法 |
|---|---|
| `npm run build` 成功 | tsc -b + vite build pass |
| `npm test` 全 green | 既存 133 + M8 追加(下記)。リグレッションなし |
| `npm run tauri build` 成功 | Rust ビルド + 署名なし .app 生成 |
| アプリ起動(手動 / または `tauri dev` HTTP 確認) | macOS で native traffic lights + Slate 中央タイトル表示、初期 5五 NORMAL |
| FS 永続化 round-trip | アプリで mutation → 終了 → 再起動 → 復元(手動) |
| dev hook ガード | `npm run build` 後 dist に hook 名 grep ヒットしない(自動)/ DEV 起動時はコンソールで定義(手動 or テスト) |
| styles diff ゼロ | M7 までと同条件で確認 |
| docs/ etc 無変更 | 保護対象の git 差分なし |

### テスト追加方針

- **tauriFsAdapter のユニットテストは原則不要**(Tauri 環境依存の
  plugin-fs を jsdom で実行できない)。代わりに:
  - `createDefaultAdapter()` の **環境判定ロジック**を `__TAURI_INTERNALS__`
    モック有無で切替できる単体テストを追加(2 ケース)。
  - **dev hook ガードの jsdom テスト**: `useSlateState` レンダ後
    `window.__demoLoad` 等が `import.meta.env.DEV` 時に定義されるか
    検証(`import.meta.env.DEV` は vitest 既定で true)。production
    時の不在は、ビルド済 `dist/assets/*.js` を読み hook 名が含まれない
    ことを assertion する build-output テストを追加(1件)。
- **手動 CP 中心**で許容な領域: Tauri アプリ実起動・traffic lights 視認・
  FS ファイル実書き込み確認・アプリ終了→再起動の復元。これらは headless
  自動化が困難で、04 §5 のテスト戦略にも「Tauri 起動の自動 e2e」は無い。
  result に手動チェックリストを書き、親が必要時に実機検証。

### 既存テスト互換性

- 既存 133 件は Web/jsdom 想定で `__TAURI_INTERNALS__` 未定義環境を前提に
  動く。`createDefaultAdapter()` 経由でも localStorage adapter が選択
  される(環境判定どおり)→ リグレッションなし。
- M7 で抽象化済の I/F を **async に拡張**するため(§3.1)、既存テストの
  fakeAdapter / localStorage 経路に async 化が波及。修正方針:
  - `PersistenceAdapter.load` を `() => Promise<PersistedState|null>` に
    変更(または `MaybePromise<...>`)。
  - `useSlateState` の init 復元を useEffect 化(現在の `useRef + 同期 load`
    から `useEffect + await adapter.load()` へ移行)。
  - M7 テスト(`restores layers/activeIdx/zoom from adapter`)は
    `act + advanceTimersByTime + flush microtasks` で復元完了を待つ
    形に修正。同期復元前提のテストを async に合わせて更新する作業が
    数件発生する見込み(具体的修正範囲は実装時に厳密化)。
  - **挙動は不変**: 起動 → 復元(数 ms 遅延)→ render の流れは Web も
    同じ。debounced save も Promise 戻りで fire-and-forget で問題なし。
  - 起動直後の「既定 main 空でレンダ → 復元値で再レンダ」の 1 フレーム
    切替は仕様変更ではなく実装ディテール。01-empty.png 等の視覚一致は
    既定状態が 5五 / NORMAL / main 空で従来と同条件。

## 7. 曖昧点 / 要レビュー判断点

1. **`identifier`**: `app.slate.desktop` / `com.slate.app` / `dev.slate.app`
   のどれか(プラン推奨 = `app.slate.desktop`、ASCII reverse-DNS、製品名
   と整合)。最終確定は親判断。後から変更すると AppData ディレクトリが
   別パスになるため、初回確定が望ましい。
2. **FS ファイル名**: `slate.json`(プラン推奨、AppData 内ではドット無し
   が自然)vs `.slate.json`(decision 8 表記準拠の隠しファイル)。
   将来マルチドキュメントの拡張子規約 `*.slate.json` は別問題で、AppData
   単一ファイルとの命名整合性をどう取るかの判断。
3. **PersistenceAdapter async 化の波及**: M7 同期 I/F を async に拡張
   する変更を本タスクで実施する(プラン推奨)。代替案: Tauri 側だけ
   別 I/F とし、useSlateState で 2 系統分岐 → 複雑化するため不採用。
   既存 M7 テストの async 化修正(数件)が発生することの承認。
4. **原子的書換**: 初期は単純 write、原子化は将来タスク(プラン推奨)。
   いま入れるか後回しか。
5. **dev hook の useEffect 配置**: `useEffect(() => { if (!DEV) return; ... })`
   形でフックルール準拠 + production tree-shake を両立する(プラン推奨)。
6. **Web 単独動作の継続性**: Web ビルド(=`npm run build` のみ)は引き続き
   localStorage adapter で動く。Tauri shell は追加レイヤ。両系統サポート
   は維持(04 §1 決定 7 でも Tauri 本命だが Web を切る指示はない)。
7. **Cargo / Rust ビルドの初回所要時間**: Tauri 初回 build は依存
   crate ダウンロード + コンパイルで数分〜10分超かかる可能性。CP 検証で
   `npm run tauri build` を1回完走させる前提で時間枠を確保する。

## 8. 作業ステップ順序

0. (レビュー後)§7 判断点 1-7 の回答反映。
1. **devDep / dep 追加**: `@tauri-apps/cli@^2`(devDep)、
   `@tauri-apps/api@^2`、`@tauri-apps/plugin-fs@^2`(dep)。
2. **`npx tauri init`**(PATH 注入下、対話入力を scripted 回答で固定)。
   生成された `src-tauri/` を `tauri.conf.json` §2 仕様に書換、
   `src-tauri/src/lib.rs` に `tauri_plugin_fs::init()` 登録、
   `src-tauri/Cargo.toml` に `tauri-plugin-fs = "2"`、
   `src-tauri/capabilities/default.json` を §2 仕様に。
3. **`PersistenceAdapter` を async I/F に拡張**:
   - `src/persistence/types.ts` の `load` 戻り値を `Promise<...>` に。
   - `src/persistence/localStorageAdapter.ts` を async 対応(中身同期で
     Promise wrap)。
   - `src/persistence/tauriFsAdapter.ts` 新規(`writeTextFile`/
     `readTextFile` + BaseDirectory.AppData + 既存 deserialize/検証
     ロジック再利用)。
   - `src/persistence/index.ts` に `createDefaultAdapter()` 追加
     (`__TAURI_INTERNALS__` 検出で切替)。
4. **`useSlateState` 初期化を async 化**:
   - `useRef(adapter.load()).current` → `useEffect` で
     `adapter.load().then(...)` 復元。既定 state は現状(main 空 / 5五 /
     zoom=1)で初期 render。
   - 復元後 `setLayers/setActiveIdx/setZoom`(復元値がある場合のみ)。
   - 既存テストの async 対応修正(act + microtask flush)。
5. **dev hook 再導入**:
   - `useSlateState` に `useEffect` を1つ追加。本体先頭で
     `if (!import.meta.env.DEV) return`。8 hook を window に生やす +
     cleanup で削除。
6. **app の chrome 切替**:
   - `src/components/TitleBar.tsx` の `.tl-lights`(faux traffic lights)を
     Tauri 環境(`__TAURI_INTERNALS__` 検出)で**非描画**に。中央タイトル
     `Slate · {layer} · {coord}` は維持。これで OS native traffic lights
     と二重描画にならない。
   - `index.html`/`main.tsx`/`styles` は無改変(NFR-2)。
7. **`npm run build` → `npm run tauri build`**:
   - Web build 成功確認(従来どおり)。
   - Rust ビルド成功確認(`export PATH=...mise/shims:$PATH` 経由)。
   - 生成 `.app`(macOS)を起動して手動 CP(traffic lights / タイトル /
     初期状態 / 付箋作成→終了→再起動で復元 / dev hook 不在)。
8. **dev hook tree-shake 検証**:
   - production `dist/assets/*.js` を grep `__demoLoad|__setCursor|
     __resetAll` でヒット 0 を assertion(自動テスト1件追加)。
9. **テスト追加**:
   - `createDefaultAdapter` 環境判定 2 件。
   - dev hook 公開(DEV)/非公開(prod、build-output 検査)1 件。
   - 既存 133 件の async 化波及修正(M7 統合 7 件中の load 系)。
10. **CP 確認 + コミット + result.md**。

## 9. コミット計画

- 単一コミット: `feat(state): M8 Tauri 化(ネイティブクロム・FS 永続化・
  dev hook ガード)`(指示に「M8 を独立コミット」とは明記ないが、過去 M
  と同様に1コミット)。Co-Authored-By 規定行付与。
- result.md は別コミット `docs(tasks): M8 result 記録`。

## 10. 申し送り(スコープ外)

- 原子的書換、CSP 強化、コード署名(公証)、ウィンドウ位置/サイズの永続化、
  マルチドキュメント(04 §9)、ビジュアルリグレッション、Linux/Windows
  ビルド検証は本タスク外。
- Tauri 初回 build の Cargo cache(数百MB)は `.gitignore` の `node_modules`
  と同様 `src-tauri/target/` を ignore する。
