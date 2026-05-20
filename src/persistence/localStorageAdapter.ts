import { ZOOM_MAX, ZOOM_MIN } from '../state/types'
import type { Arrow, Cell, Layer } from '../state/types'
import type { PersistedState, PersistenceAdapter } from './types'

export const DEFAULT_DOC_KEY = 'slate:doc:default'

const DIRS = ['h', 'j', 'k', 'l'] as const

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function parseCell(v: unknown): Cell | null {
  if (!isPlainObject(v) || typeof v.text !== 'string') return null
  return { text: v.text }
}

function parseArrow(v: unknown): Arrow | null {
  if (!isPlainObject(v)) return null
  const { fromCol, fromRow, dir } = v
  if (
    typeof fromCol !== 'number' ||
    typeof fromRow !== 'number' ||
    typeof dir !== 'string' ||
    !(DIRS as readonly string[]).includes(dir)
  ) {
    return null
  }
  return { fromCol, fromRow, dir: dir as Arrow['dir'] }
}

function parseLayer(v: unknown): Layer | null {
  if (!isPlainObject(v)) return null
  if (typeof v.id !== 'string' || typeof v.name !== 'string') return null
  if (!isPlainObject(v.cells) || !Array.isArray(v.arrows)) return null

  const cells: Record<string, Cell> = {}
  for (const [k, raw] of Object.entries(v.cells)) {
    const cell = parseCell(raw)
    if (!cell) return null
    cells[k] = cell
  }
  const arrows: Arrow[] = []
  for (const raw of v.arrows) {
    const arrow = parseArrow(raw)
    if (!arrow) return null
    arrows.push(arrow)
  }
  return { id: v.id, name: v.name, cells, arrows }
}

// 破損 / 範囲外データは null を返し、呼び出し側が既定状態へフォールバック
// する(03 §11「不正/破損データは安全に既定へ」)。
function parse(raw: string): PersistedState | null {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isPlainObject(data)) return null
  if (!Array.isArray(data.layers) || data.layers.length === 0) return null

  const layers: Layer[] = []
  for (const raw of data.layers) {
    const layer = parseLayer(raw)
    if (!layer) return null
    layers.push(layer)
  }

  const activeIdx =
    typeof data.activeIdx === 'number' &&
    Number.isInteger(data.activeIdx) &&
    data.activeIdx >= 0 &&
    data.activeIdx < layers.length
      ? data.activeIdx
      : 0

  const zoom =
    typeof data.zoom === 'number' && Number.isFinite(data.zoom)
      ? Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, data.zoom))
      : 1

  return { layers, activeIdx, zoom }
}

export function createLocalStorageAdapter(): PersistenceAdapter {
  return {
    async load(docKey = DEFAULT_DOC_KEY) {
      let raw: string | null
      try {
        raw = window.localStorage.getItem(docKey)
      } catch {
        return null
      }
      if (raw == null) return null
      return parse(raw)
    },
    save(state, docKey = DEFAULT_DOC_KEY) {
      const payload: PersistedState = {
        layers: state.layers,
        activeIdx: state.activeIdx,
        zoom: state.zoom,
      }
      try {
        window.localStorage.setItem(docKey, JSON.stringify(payload))
      } catch {
        // 容量超過 / プライベートモード等の write 失敗は黙殺する。
        // 永続化はベストエフォートで、in-memory state は不変。
      }
    },
  }
}
