import type { Layer } from '../state/types'

export const MAX_HISTORY = 60

// cells の各値 / arrows の各要素を 1 段スプレッドで複製。プロトタイプ
// (helpers.jsx cloneLayers)の挙動を固定。text は文字列で実質 deep のため
// この浅さで十分。将来 cell/arrow に入れ子オブジェクトを足す場合は要拡張。
export const cloneLayers = (layers: Layer[]): Layer[] =>
  layers.map((L) => ({
    id: L.id,
    name: L.name,
    cells: Object.fromEntries(
      Object.entries(L.cells || {}).map(([k, v]) => [k, { ...v }]),
    ),
    arrows: (L.arrows || []).map((a) => ({ ...a })),
  }))

export function pushHistory(
  undo: Layer[][],
  layers: Layer[],
  maxHistory: number = MAX_HISTORY,
): { undo: Layer[][]; redo: Layer[][] } {
  const next = [...undo, cloneLayers(layers)]
  if (next.length > maxHistory) next.shift()
  return { undo: next, redo: [] }
}

// 空時は null(state 層が `already at oldest` を flashMsg する)。
export function popUndo(
  undo: Layer[][],
  redo: Layer[][],
  current: Layer[],
): { undo: Layer[][]; redo: Layer[][]; layers: Layer[] } | null {
  if (undo.length === 0) return null
  const prev = undo[undo.length - 1]
  return {
    undo: undo.slice(0, -1),
    redo: [...redo, cloneLayers(current)],
    layers: prev,
  }
}

// 空時は null(state 層が `already at newest` を flashMsg する)。
export function popRedo(
  undo: Layer[][],
  redo: Layer[][],
  current: Layer[],
): { undo: Layer[][]; redo: Layer[][]; layers: Layer[] } | null {
  if (redo.length === 0) return null
  const next = redo[redo.length - 1]
  return {
    undo: [...undo, cloneLayers(current)],
    redo: redo.slice(0, -1),
    layers: next,
  }
}
