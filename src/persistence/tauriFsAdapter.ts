import {
  BaseDirectory,
  exists,
  readTextFile,
  writeTextFile,
} from '@tauri-apps/plugin-fs'
import { ZOOM_MAX, ZOOM_MIN } from '../state/types'
import type { Arrow, Cell, Layer } from '../state/types'
import type { PersistedState, PersistenceAdapter } from './types'

// SSOT decision 8(docs/04 §「確定済みの意思決定」)のリテラル `.slate.json`。
// AppData 配下の単一ドキュメントとして固定。capabilities/default.json の
// fs:allow-{read,write}-text-file の allow パスと厳密一致する必要がある。
export const DEFAULT_FILE = '.slate.json'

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

export function createTauriFsAdapter(): PersistenceAdapter {
  return {
    async load(docKey = DEFAULT_FILE) {
      try {
        const ok = await exists(docKey, { baseDir: BaseDirectory.AppData })
        if (!ok) return null
        const raw = await readTextFile(docKey, {
          baseDir: BaseDirectory.AppData,
        })
        return parse(raw)
      } catch {
        return null
      }
    },
    async save(state, docKey = DEFAULT_FILE) {
      const payload: PersistedState = {
        layers: state.layers,
        activeIdx: state.activeIdx,
        zoom: state.zoom,
      }
      try {
        await writeTextFile(docKey, JSON.stringify(payload), {
          baseDir: BaseDirectory.AppData,
        })
      } catch {
        // 原子的書換は将来タスク(docs/04 §9 永続化堅牢化)。現状は単純 write、
        // 破損時は parse 側の検証で null→既定フォールバックが効く。
      }
    },
  }
}
