# 04 — 実装計画

> 最終更新: 2026-05-20 / 一次情報: `design_handoff_shogi_notes/`

[← index](index.md) | 前: [02 画面デザイン](02-screen-design.md)

---

## ✅ 確定済みの意思決定(2026-05-20)

> **この 2 点はユーザーレビューで確定済み**。実装計画は以下の確定に基づく。
> 決定 7 → **Tauri** / 決定 8 → **`.slate.json`**。

### 決定 7 — 本命プラットフォーム → **Tauri で確定**

| 選択肢 | バンドル | ネイティブ統合 | プロトタイプ移植容易性 | キーボード制御 | 永続化 |
|---|---|---|---|---|---|
| **Tauri**(推奨) | 最小(Rust コア + システム WebView) | Rust 側で十分・FS/通知等 | 高(Web フロントをほぼそのまま) | WebView 上でグローバル keydown 完全制御 | Rust FS で app データに JSON |
| **Electron** | 大(Chromium 同梱) | 最も厚い(Node 全部) | 高(Web フロントそのまま) | 完全制御 | Node `fs` で容易 |
| **プレーン Web** | なし(ブラウザ) | なし | 最も高い(変更ほぼ不要) | ブラウザ既定キーと競合の懸念(`Tab`/`Cmd+R` 等) | localStorage のみ |
| **SwiftUI** | 中(ネイティブ .app) | 完全ネイティブ | **低**(全 UI を作り直し、トークンも手移植) | NSEvent モニタで制御可だが実装コスト大 | ネイティブ FS |

**推奨: Tauri。** 理由: README L42–49 がユーザーブリーフとして Mac デスクトップを本命と
し、Web フロント資産(`components.jsx`/`styles.css`)をほぼそのまま移植でき、バンドルが
小さく、ネイティブウィンドウクロム(タイトルバー着色維持)と FS 永続化を Rust 側で
無理なく実装できるため。完全ネイティブ要求が後から出た場合のみ SwiftUI を再評価。

### 決定 8 — 永続化フォーマット → **`.slate.json` で確定**

| 選択肢 | 長所 | 短所 |
|---|---|---|
| **`.slate.json`**(推奨) | スキーマが状態オブジェクトと 1:1、パース単純、堅牢、debounce 自動保存に最適 | 単体では人間が読みづらい |
| **`.md` + JSON frontmatter** | Markdown として開ける/Mermaid を本文に併記でき共有が自然 | パース/復元が複雑、frontmatter とエクスポート本文の二重管理、破損リスク |

**推奨: `.slate.json`。** 理由: 永続化対象は `{ layers, activeIdx }` という
構造化状態([03 §11](03-functional-spec.md#11-永続化))で、自動保存(debounce ~300ms)
との相性とデータ堅牢性を最優先すべきため。共有は別機能の **Mermaid/`.md` 書き出し**
([§9](#9-将来拡張))で担い、保存形式とは分離する。

---

## 1. 技術選定(まとめ)

- フロント: React(プロトタイプ準拠)+ ビルドは Vite。`key-engine`/`helpers` は
  フレームワーク非依存の純モジュールに切り出す(テスト容易性)。
- シェル: **Tauri で確定**(決定 7、2026-05-20)。
- スタイル: `styles.css` のトークンを CSS カスタムプロパティとして**逐語移植**(NFR-2)。

## 2. アーキテクチャ / モジュール分割

| レイヤー | 責務 |
|---|---|
| `key-engine`(純関数) | `matchBuffer(buf)` の done/pending/reject 判定。UI 非依存。 |
| `coords`(純関数) | 筋段↔col/row 変換、`cellKey`/`parseKey`/`inBounds`/`DIR`。 |
| `mermaid`(純関数) | `exportMermaid(layer, opts)`。 |
| `history`(純関数) | `cloneLayers`、undo/redo スタック操作。 |
| `state`(アプリ状態) | 状態オブジェクト([03 §11](03-functional-spec.md#11-状態オブジェクト型))、mutation primitives、key ディスパッチ。 |
| `components`(表示) | TitleBar / LayersPanel / Board / CmdBar / Minimap / CheatSheet / StatusBar / FocusEditor / HelpOverlay / ExportOverlay。 |
| `persistence`(アダプタ) | Tauri FS に `.slate.json` を自動保存(決定 8)。 |

## 3. プロトタイプ → 本実装 移植マッピング

| プロトタイプ | 行 | 本実装モジュール |
|---|---|---|
| `key-engine.jsx` | 87 | `key-engine`(`matchBuffer` をそのまま純関数化、`window` 代入を撤去) |
| `helpers.jsx` | 104 | `coords`(座標/`DIR`/`cellKey`)+ `mermaid`(`exportMermaid`)+ `history`(`cloneLayers`)へ分割 |
| `app.jsx` | 577 | `state`(useState 群・stateRef・mutation primitives `pushHistory`/`updateActiveLayer`/`flashMsg`、`moveCursor`/`jumpCoord`/`enterInsert`/`exitInsert`/`deleteSticky`/`deleteCell`/`yank`/`paste`/`toggleArrow`/`doUndo`/`doRedo`/`cycleLayer`/`runCommand`/`runSearch`/`searchStep`/`dispatch`)+ グローバル keydown ディスパッチャ + dev hook(dev フラグでガード) |
| `components.jsx` | 544 | `components`(各 React コンポーネントを 1 ファイル/コンポーネントへ。インライン style は CSS クラス化を検討) |
| `styles.css` | 451 | グローバルトークン(`:root`)+ コンポーネント別スタイル。値は逐語移植 |
| `shogi-notes.html` | — | アプリシェル(React/ビルド成果物のマウントポイント)。Tauri ウィンドウ設定へ置換 |
| `screenshots/*.png` | — | ビジュアルリグレッションの基準画像 |

## 4. フェーズ / マイルストーン

| M | 内容 | 完了基準 |
|---|---|---|
| M1 | 静的レイアウト + トークン | 4 リージョン + ウィンドウクロムが 01-empty.png と一致 |
| M2 | 移動・座標系 | `hjkl`/矢印/count/`55`/`gg`/`G`、状態バー座標表示 |
| M3 | 付箋 + focus editor | `i`/`a`/`Enter`/`x`、focus editor の commit 挙動([03 §1.2](03-functional-spec.md#12-focus-editorinsert-モード)) |
| M4 | 矢印 + minimap | `z{hjkl}` トグル・境界外拒否、矢印 SVG、minimap 反映 |
| M5 | 検索/コマンド/undo | `/`・`n`/`N`、`:` 全コマンド、`u`/`Cmd・Ctrl+R`、`yy`/`p` |
| M6 | Mermaid + overlay | `:export`/help overlay、`exportMermaid` 出力が [03 §10](03-functional-spec.md#10-mermaid-エクスポート仕様) と一致 |
| M7 | 永続化 | `.slate.json`(決定 8)へ自動保存(debounce ~300ms)・zoom 永続化 |
| M8 | 本命プラットフォーム化 | Tauri(決定 7)。ネイティブクロム・FS 永続化・dev hook ガード |

## 5. テスト戦略

- **`matchBuffer` 純関数テスト**: [03 §2.1](03-functional-spec.md#21-コマンド文法表done)/[§2.2](03-functional-spec.md#22-有効な-pending-接頭辞) の全パターンと境界(`55` が `Nj` より先、count 接頭辞、reject→単キー再試行)を網羅。
- **`exportMermaid` スナップショット**: ソート順 `row→col`、`"`→`#quot;`、`\n`→`<br/>`、ノード集合(付箋∪矢印端点)、空レイヤー。
- **座標変換 property test**: `sujiToCol∘colToSuji` 等の往復不変、`inBounds` 境界。
- **キーディスパッチ統合**: モード遷移・優先順位([03 §1.1](03-functional-spec.md#11-入力ディスパッチの優先順位appjsx-グローバル-keydown))。
- **ビジュアルリグレッション**: 6 スクショを基準にレンダリング比較(NFR-2)。

## 6. リスクと対策

| リスク | 対策 |
|---|---|
| キーイベント横取り(ブラウザ既定 `Tab`/`Cmd+R` と競合) | デスクトップシェル(Tauri/Electron)で WebView キーを掌握。プレーン Web は非推奨理由として明記 |
| IME 入力と 1 文字バッファの干渉 | `key.length !== 1` 除外を踏襲し、`compositionstart/end` 中はバッファ投入を抑止 |
| focus editor の click-outside commit の取りこぼし | overlay クリック=commit、エディタ内 `stopPropagation` を踏襲しテスト化 |
| undo メモリ(全レイヤー deep clone × 60) | 本実装で深さを調整可能に、構造共有 or 差分 snapshot を検討 |
| ピクセル忠実度の劣化 | トークン逐語移植 + ビジュアルリグレッション(§5) |

## 7. 制約・前提(再掲)

詳細は [01 §7](01-requirements.md#7-制約・前提)。盤面 9×9 固定、Mermaid `TD` 固定(現状)、
内部 0-index、矢印行き先は `dir` から暗黙。

## 8. 参照

- 機能の正準定義: [03 機能仕様](03-functional-spec.md)
- 画面・トークンの正準定義: [02 画面デザイン](02-screen-design.md)

## 9. 将来拡張

README L372 / L409–428 / L523–537:

- **永続化**(NFR-3、決定 8)— `{ layers, activeIdx }` をディスクへ、自動保存。
- **直接 Mermaid ファイル書き出し** — `:export file` / `:write` で現レイヤー(または全
  レイヤー連結)を `.md` へ。各レイヤーは `## {name}` + ` ```mermaid ` フェンス。
- **Mermaid 方向選択** — `:export LR`(現状 `TD` ハードコード)。
- **マルチドキュメント** — 各ボードを `.slate.json` 等で open(決定 8 と整合)。
- **ウィンドウリサイズ対応**(プロトタイプは固定)。
- **dev/screenshot hook のガード**(本実装では dev フラグ、[03 §12](03-functional-spec.md#12-dev-screenshot-hook))。
