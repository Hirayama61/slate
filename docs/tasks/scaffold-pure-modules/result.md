# Result — (A) Scaffold + (B) 純関数モジュール + ユニットテスト

> task-id: scaffold-pure-modules / branch: feat/slate-implementation
> 完了日: 2026-05-20 / plan: ./plan.md

## サマリ

(A) Vite + React + TypeScript(strict)+ Vitest を repo root に scaffold し、
04 §2 の 7 ディレクトリ骨格を作成。(B) key-engine / coords / mermaid / history
を一次情報から逐語移植して TS 化(`window` 撤去・型付けのみ、挙動不変)し、
Vitest 58 件で 03 §2/§5/§10/§11 との一致を検証。`npm test`(58 pass)/
`npm run build`(成功)/`npm run dev`(HTTP 200)すべて通過。styles.css は
差分ゼロの逐語移植を検証済み。

## 確定スタックバージョン(npm install 解決の実体)

| パッケージ | 宣言 | インストール実体 |
|---|---|---|
| react / react-dom | ^19.2.6 | 19.2.6 |
| typescript | ~6.0.2 | 6.0.3 |
| vite | ^8.0.12 | 8.0.13 |
| @vitejs/plugin-react | ^6.0.1 | 6.0.2 |
| vitest | ^3.2.4 | 3.2.4(内部 vite 7.3.3) |
| @vitest/coverage-v8 | ^3.2.4 | 3.2.4 |
| fast-check | ^4.3.0 | 4.8.0 |
| Node / npm | — | v24.15.0 / 11.12.1 |

> 注: vitest 3.2.4 は内部に vite 7.3.3 を bundle し、root の vite 8(rolldown)と
> Vite plugin 型が衝突する。回避のため **vitest 設定を `vitest.config.ts` に分離**し
> `vite.config.ts` は素の vite 設定のままにした(`vitest/config` の defineConfig に
> react plugin を渡すと型不一致になるため)。これは vitest+vite8 環境の prevailing
> な回避策。純関数テストは `.ts` のみで react plugin 不要のため問題なし。

## テスト結果

```
npm test → vitest run
 Test Files  4 passed (4)
      Tests  58 passed (58)
```

| ファイル | 件数 | 内容 |
|---|---|---|
| src/key-engine/index.test.ts | 21 | matchBuffer 全パターン+境界(`55`優先・count接頭辞・pending・reject→単キー再試行) |
| src/coords/index.test.ts | 12 | 往復 property(fast-check)・既知値・inBounds 境界・DIR |
| src/mermaid/index.test.ts | 11 | 空/付箋∪端点/ソート row→col/ID/エスケープ/direction/§10 example スナップショット |
| src/history/index.test.ts | 14 | cloneLayers deep 性・pushHistory/popUndo/popRedo・深さ60境界 |

- `npm run build`: `tsc -b`(app+node+test の 3 プロジェクト型検査)+ `vite build` 成功。
- `npm run dev`: `http://localhost:5173/` HTTP 200・index 配信確認。
- 純関数 4 モジュールはテストで全分岐網羅(エンジン判定順・prefix・スタック上限等)。

## styles.css 逐語移植の検証

`src/styles/tokens.css`(styles.css L1-26 = ヘッダコメント+`:root`)+
`src/styles/app.css`(`@import './tokens.css';` 2 行 + styles.css L28-451)に分割。
再構成して原本と比較:

```
diff design_handoff_shogi_notes/styles.css <(tokens.css + 空行 + app.css本体)
→ DIFF: ZERO
```

差分は `app.css` 先頭の `@import` 追記 2 行のみ(指示どおり)。値・セレクタ・
コメント・空行すべて無改変(NFR-2 充足)。

## 変更 / 追加ファイル一覧

### scaffold(root)
- `package.json`(name=slate / test スクリプト / vitest・fast-check・coverage 追加)
- `package-lock.json`(新規)
- `index.html`(title → `Slate`)
- `vite.config.ts`(素の vite 設定)
- `vitest.config.ts`(新規・test 設定分離)
- `tsconfig.json`(test project 参照追加)
- `tsconfig.app.json`(`strict:true` 追加・`*.test.ts` を build から exclude)
- `tsconfig.node.json`(vitest.config.ts include・types に vitest 追加)
- `tsconfig.test.json`(新規・テスト型検査用)
- `eslint.config.js`(scaffold 既定のまま)
- `.gitignore`(`coverage` 追加)
- `public/favicon.svg`
- `src/main.tsx`(import を `./styles/app.css` に差替)
- `src/App.tsx`(マウント確認用プレースホルダ)
- `src/vite-env.d.ts`

### 純関数モジュール(B)
- `src/key-engine/types.ts`(Dir/Command/MatchResult 判別共用体)
- `src/key-engine/index.ts`(matchBuffer 逐語移植・window 撤去)
- `src/coords/index.ts`(座標変換/DIR/cellKey/parseKey/inBounds 逐語)
- `src/mermaid/index.ts`(exportMermaid 逐語・MermaidLayer 緩い型)
- `src/history/index.ts`(cloneLayers 逐語 + pushHistory/popUndo/popRedo 純関数化)

### 状態型・骨格
- `src/state/types.ts`(03 §11 AppState/Layer/Cell/Arrow/Mode + ズーム定数。Dir は key-engine から re-export = 単一真実源)
- `src/state/index.ts`(型 re-export 骨格)
- `src/components/index.ts`(骨格・後続M)
- `src/persistence/index.ts`(骨格・後続M)

### スタイル(逐語移植)
- `src/styles/tokens.css`
- `src/styles/app.css`

### テスト
- `src/key-engine/index.test.ts`
- `src/coords/index.test.ts`
- `src/mermaid/index.test.ts`
- `src/history/index.test.ts`

### 保護対象(無変更を確認)
- `docs/` `design_handoff_shogi_notes/` `README.md` 一切変更なし。

## 設計判断(plan 回答どおり実施)

- history: 個別純関数 + 空時 `null`(flashMsg は state 層委譲)。クラス集約は不採用。
- cloneLayers: cells 値/arrows 要素 1 段 spread のプロトタイプ挙動を固定。前提を
  コードコメントに明記(将来入れ子追加時は要拡張)。
- 型単一真実源: state/types の Layer/Arrow。Dir のみ key-engine/types 起点で
  state が re-export(循環回避)。mermaid は構造的部分型の MermaidLayer を受理。
- テスト co-locate(`src/<mod>/*.test.ts`)。一時 dir scaffold → 必要物のみ root 移送。

## 申し送り(今回スコープ外)

- state mutation primitives / 各 React components / persistence(`.slate.json`)/
  Tauri 化 / dev hook ガード / ビジュアルリグレッションは後続 M。
- key-engine テストの当初想定 1 件(`matchBuffer('12')` を count pending と誤想定)
  を修正。実装は 03 §2.1 評価順 1(`^[1-9][1-9]$` 優先で `12`=JUMP 1筋2段)どおりで
  正しく、テスト側を「2桁は全て JUMP 先行、純 count pending は 1 桁のみ」に訂正済み。
- eslint は完了基準外のため scaffold 既定のまま(test/vitest 用 globals 設定は
  後続で必要なら追加)。`npm run lint` は今回検証対象外。
