# 01 — 要件定義

> 最終更新: 2026-05-20 / 一次情報: `design_handoff_shogi_notes/`

[← index](index.md) | 次: [03 機能仕様](03-functional-spec.md)

---

## 1. 背景・目的

会議中やソロのブレインストーミングで、情報を高速に整理するための
**キーボード専用「思考ボード」**。9×9 グリッドを将棋座標表記と Vim 風コマンドで
操作し、付箋と4方向矢印を配置し、結果を Mermaid flowchart として書き出して
任意の Markdown 文書に貼り付ける(README L3–11)。

中核ユースケース(README L7–11):

- 会議中の高速情報キャプチャ(キーボードのみ、マウス不要)
- 複数 **レイヤー**(1トピック1ボード、`Tab` で切替)による個人の思考整理
- Mermaid → Markdown による即時共有

## 2. ペルソナとユースケース

| ペルソナ | 状況 | 必要なこと |
|---|---|---|
| 会議中のメモ取り | 議論を止めずに要点・関係を捕捉 | マウスに触れず打鍵だけで付箋・矢印・レイヤー操作が完結 |
| ソロのブレインストーマー | 1人で論点を構造化 | レイヤーで話題を分離、俯瞰(zoom out / minimap)、検索 |
| 共有する人 | 整理結果を他者へ渡す | Mermaid を生成して Markdown(GitHub/Obsidian/Notion 等)に貼付 |

## 3. 対象プラットフォーム

README L42–49・L30–33 より:

- **Mac デスクトップアプリを本命**(ユーザーの当初ブリーフ)。推奨パス: **Tauri**
  (小バンドル・Rust コア・Web フロント)または **Electron**(Node 統合が厚い場合)。
- 完全ネイティブ Mac を望むなら **SwiftUI**。ブラウザ専用で良ければ **プレーン Web** で十分。
- **キーボードのみで全機能が動く** こと(MUST)。マウスは fallback のみ
  (サイドパネルのレイヤークリックで切替できる程度)。
- **ウィンドウクロム**: プロトタイプは擬似 macOS トラフィックライトを描画。実 Mac アプリ
  ではネイティブクロムを使う(Electron `titleBarStyle: "hiddenInset"` /
  SwiftUI `.windowStyle(.titleBar)`)が、**パネル色に合わせたダークなタイトルバー
  着色は維持**する。

> 本命プラットフォームは **Tauri で確定**(2026-05-20、決定 7)。
> [04 §「✅ 確定済みの意思決定」](04-implementation-plan.md#確定済みの意思決定2026-05-20) を参照。

## 4. 機能要件 (MUST)

| ID | 機能 | 概要(詳細は [03](03-functional-spec.md)) |
|---|---|---|
| FR-1 | カーソル移動 | `hjkl`/矢印キー、count 接頭辞(`3j`)、座標ジャンプ `55`/`gg`/`G` |
| FR-2 | 付箋 CRUD | `i`/`a`/`Enter` で focus editor 編集、`x` 削除、`yy`/`p` ヤンク/ペースト |
| FR-3 | 矢印 | `z{hjkl}` で4方向トグル(再押下で削除)、境界外は拒否 |
| FR-4 | レイヤー | `Tab`/`⇧Tab` 切替、`:layer add|rename|del`(別名あり) |
| FR-5 | 検索 | `/text` 現レイヤー部分一致、`n`/`N` で前後移動 |
| FR-6 | コマンドライン | `:` コマンド(`:export` / `:help` / **`:clear`**(現レイヤー空化、undo 可) / `:layer …` / 座標 jump / `:q`・`:w`・`:wq`)。各サブコマンド詳細は [03 §8](03-functional-spec.md#8-コマンドライン) |
| FR-7 | undo/redo | `u` / `Ctrl・Cmd+R`、全レイヤー snapshot 方式、深さ 60 |
| FR-8 | zoom | `+`/`-`/`=`(60%–160%、step 0.15) |
| FR-9 | Mermaid エクスポート | `:export` で overlay 表示、`flowchart TD` 文字列生成 |
| FR-10 | ヘルプ overlay | `?` / `:help` で全キー一覧 |
| FR-11 | dd | 付箋 + その升発の全矢印を削除 |

## 5. 非機能要件

| ID | 区分 | 要件 |
|---|---|---|
| NFR-1 | 操作性 | **キーボードのみで全機能完結**(MUST)。マウスは fallback。 |
| NFR-2 | 視覚忠実度 | 色・タイポ・間隔・全キー操作は確定。**ピクセル忠実に再現**(MUST)。Gruvbox 系パレットと JetBrains Mono / SF Mono スタックはアイデンティティ。理由なく代替しない(README L36–38)。 |
| NFR-3 | 永続化 | 本実装は `{ layers, activeIdx }` をディスク永続化(MUST)。Web=localStorage、Tauri/Electron=appデータ内 JSON、変更ごとに自動保存(debounce ~300ms)。プロトタイプは in-memory のみ(README L409–414)。永続化フォーマットは **`.slate.json` で確定**(決定 8)。詳細は [03 §11 永続化](03-functional-spec.md#11-永続化) / [04 §「✅ 確定済みの意思決定」](04-implementation-plan.md#確定済みの意思決定2026-05-20)。 |
| NFR-4 | 履歴 | undo/redo 履歴の最大深さ 60(本実装ではもっと大きくして良い、README L354)。 |
| NFR-5 | 性能・寸法 | 盤面は 9×9 固定。プロトタイプはウィンドウ 1280×780 固定(視覚忠実度のため)。本実装ではリサイズ可(README L74)。 |
| NFR-6 | zoom 永続化 | 最後の zoom 値をセッション跨ぎで永続化(本実装、README L256)。 |
| NFR-7 | フォント | `JetBrains Mono` を優先、`SF Mono`/`Menlo`(macOS 同梱)へフォールバック。外部画像アセットなし、SVG はインライン(README L505–507)。 |

## 6. スコープ / 非スコープ

**スコープ(本実装で実現)**

- §4 の全機能要件 + 永続化(NFR-3)+ zoom 永続化(NFR-6)。
- ネイティブウィンドウクロム化(プラットフォーム確定後)。

**非スコープ / 将来拡張(プロトタイプにはない・README L409–428, L372)**

- 永続化(プロトタイプは in-memory)。
- 直接 Mermaid ファイル書き出し(`:export file` / `:write`)。
- Mermaid 方向の選択(`:export LR` — 現状 `TD` 固定)。
- マルチドキュメント(各ボードを `.slate.json` 等で open)。
- ウィンドウリサイズ対応(プロトタイプは固定)。
- dev/screenshot hook の本番公開(本実装では dev フラグでガード、README L523–537)。

詳細は [04 §将来拡張](04-implementation-plan.md#9-将来拡張)。

## 7. 制約・前提

- 将棋座標規約に従う: 筋は右→左 `1..9`、段は上→下 `一..九`。内部は 0-index grid。
- セル間矢印の行き先は `dir` から暗黙に決まる(独立した to 座標は持たない)。
- Mermaid 出力方向は現状 `TD` ハードコード。
- プロトタイプの React + Babel + inline JSX は試作用。本実装はコードベース標準スタックを使う(README L30–32)。
