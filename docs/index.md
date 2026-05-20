# Slate — SSOT ドキュメント

> 最終更新: 2026-05-20 / 一次情報: `design_handoff_shogi_notes/`

このページは **Slate**(プロトタイプ時の仮称 "shogi-notes")プロジェクトの
**SSOT (Single Source of Truth)** 入口です。
要件・画面・機能・実装計画はすべて本 `docs/` 配下に集約します。

---

## このドキュメント群について

- 一次情報は `design_handoff_shogi_notes/`(README + プロトタイプのソース + スクショ)。
- README は **production code ではなく**「見た目・挙動を再現するための高忠実度リファレンス」。
  本書はそれをコードと突合して構造化した SSOT。
- **実装(プロトタイプの jsx/css)とREADME本文が食い違う箇所は「実装を正」とし、
  README該当行との差を脚注で明示**する(レビュー時の混乱防止)。

## プロダクト一行サマリ

**Slate** は、キーボードのみで操作する Vim 風 9×9 将棋座標ノートボード。
セルに **付箋(sticky)** と **4方向矢印(arrow)** を置き、**Mermaid flowchart** として
書き出して任意の Markdown に貼れる。本命は Mac デスクトップアプリ(Tauri で確定)。

---

## ✅ 確定済みの意思決定(2026-05-20)

プロトタイプの README が両論併記/未確定としていた業務判断は、ユーザーレビューで
以下のとおり**確定**しました。実装計画はこの確定に基づきます。

| # | 論点 | 確定 |
|---|---|---|
| 7 | **本命プラットフォーム** | [04 §「✅ 確定済みの意思決定」](04-implementation-plan.md#確定済みの意思決定2026-05-20) — **Tauri** で確定 |
| 8 | **永続化フォーマット** | [04 §「✅ 確定済みの意思決定」](04-implementation-plan.md#確定済みの意思決定2026-05-20) — **`.slate.json`** で確定 |

---

## ドキュメントマップ(推奨閲読順)

| 順 | ドキュメント | 役割 |
|---|---|---|
| 1 | [index.md](index.md)(本書) | SSOT入口・ドキュメントマップ・用語集 |
| 2 | [01-requirements.md](01-requirements.md) | 要件定義: 背景・ペルソナ・プラットフォーム・機能/非機能要件・スコープ |
| 3 | [03-functional-spec.md](03-functional-spec.md) | 機能仕様: 状態機械・キーバッファ・座標系・データモデル・Mermaid・永続化 |
| 4 | [02-screen-design.md](02-screen-design.md) | 画面デザイン: 4リージョン詳細・状態別スクショ・デザイントークン全転記 |
| 5 | [04-implementation-plan.md](04-implementation-plan.md) | 実装計画: 技術選定・移植マッピング・フェーズ・テスト・リスク・将来拡張 |

> 注: 02 は 03 のデータモデル/モード定義を参照するため、03 を先に読むと理解が速い。

---

## 用語集

| 用語 | 定義 |
|---|---|
| **将棋座標** | 盤面の升をさす表記。`筋`(file)と `段`(rank)の組(例: `5五`)。 |
| **筋 (suji / file)** | 横方向の列番号 `1..9`。盤面の **右端が 1**、左端が 9(右→左)。内部 `col` とは `筋 = 9 - col`。 |
| **段 (dan / rank)** | 縦方向の行番号。漢数字 `一..九`(`1..9`)。**上端が一**、下端が九(上→下)。内部 `row` とは `段 = row + 1`。 |
| **内部 grid** | 実装の座標系。`col 0..8` を画面左→右、`row 0..8` を画面上→下。変換: `colToSuji=9-col`, `rowToDan=row+1`, `sujiToCol=9-suji`, `danToRow=dan-1`。 |
| **KANJI_DIGITS** | `['一','二','三','四','五','六','七','八','九']`(段の表示)。 |
| **cellKey** | セルの一意キー。文字列 `"col,row"`(0-index)。例: `"4,4"` = 5五。 |
| **layer(レイヤー)** | 1トピック1ボード。`{ id, name, cells, arrows }`。`Tab`/`⇧Tab` で循環。既定は `main`。 |
| **sticky(付箋)** | セル内に置くテキストノート。`cells[key] = { text }`。 |
| **arrow(矢印)** | セル間の4方向矢印。`{ fromCol, fromRow, dir }`、`dir ∈ 'h'|'j'|'k'|'l'`。行き先は暗黙。 |
| **mode(モード)** | 4状態機械: `NORMAL` / `INSERT` / `COMMAND` / `SEARCH`。状態バーに表示。 |
| **key buffer / pending** | NORMAL モードで打鍵を貯めるバッファ。`matchBuffer` が done/pending/reject を返す。 |
| **focus editor** | INSERT 時に盤面中央に開く大きめのテキストエディタ(70px セルへの直接入力が窮屈なため)。 |
| **minimap** | 右パネル上部の 9×9 ミニ盤(付箋・矢印・カーソルの俯瞰)。 |
| **cheatsheet** | 右パネル下部の常設キー早見表。 |
| **Mermaid export** | 現レイヤーを `flowchart TD` 文字列に変換する機能(`:export`)。 |
| **undo/redo** | 全 `layers` をディープ clone した snapshot をスタックに積む方式。履歴深さ 60。 |
| **dev hook** | プロトタイプが `window` に公開するスクショ/テスト用関数群。本実装では dev フラグでガード。 |

## 凡例

- **MUST**: 必須要件 / **SHOULD**: 推奨要件。
- デザイントークンは `--bg0` のように CSS カスタムプロパティ名で表記。値は [02](02-screen-design.md) に全転記。
- 「README L\<n\>」は `design_handoff_shogi_notes/README.md` の行番号を指す。
