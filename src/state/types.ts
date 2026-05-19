import type { Dir } from '../key-engine/types'

export type { Dir } from '../key-engine/types'

export type Mode = 'NORMAL' | 'INSERT' | 'COMMAND' | 'SEARCH'

export interface Cell {
  text: string
}

export interface Arrow {
  fromCol: number
  fromRow: number
  dir: Dir
}

export interface Layer {
  id: string
  name: string
  cells: Record<string, Cell>
  arrows: Arrow[]
}

export interface AppState {
  layers: Layer[]
  activeIdx: number
  cursor: { col: number; row: number }
  mode: Mode
  editBuffer: string
  cmdValue: string
  searchQuery: string
  searchMatches: string[]
  searchIdx: number
  undoStack: Layer[][]
  redoStack: Layer[][]
  clipboard: { text: string } | null
  pendingBuf: string
  showHelp: boolean
  showExport: boolean
  zoom: number
  message: string
}

export const BASE_CELL_PX = 70
export const ZOOM_MIN = 0.6
export const ZOOM_MAX = 1.6
export const ZOOM_STEP = 0.15
