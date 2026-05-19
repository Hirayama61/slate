import type { Dir } from '../key-engine/types'

export const KANJI_DIGITS: readonly string[] = [
  '一', '二', '三', '四', '五', '六', '七', '八', '九',
]
export const ARABIC_DIGITS: readonly string[] = [
  '1', '2', '3', '4', '5', '6', '7', '8', '9',
]

// Internal grid: col 0..8 left→right, row 0..8 top→bottom on screen.
// Shogi 筋(file) 1..9 numbered right→left → 筋 = 9 - col.
// Shogi 段(rank) 一..九 numbered top→bottom → 段 = row + 1.
export const colToSuji = (col: number): number => 9 - col
export const rowToDan = (row: number): number => row + 1
export const sujiToCol = (suji: number): number => 9 - suji
export const danToRow = (dan: number): number => dan - 1

export const coordStr = (col: number, row: number): string =>
  `${colToSuji(col)}${KANJI_DIGITS[row]}`

export const coordKanji = (
  col: number,
  row: number,
): { suji: string; dan: string } => ({
  suji: String(colToSuji(col)),
  dan: KANJI_DIGITS[row],
})

export const cellKey = (col: number, row: number): string => `${col},${row}`

export const parseKey = (k: string): { col: number; row: number } => {
  const [c, r] = k.split(',').map(Number)
  return { col: c, row: r }
}

export const inBounds = (col: number, row: number): boolean =>
  col >= 0 && col < 9 && row >= 0 && row < 9

export const DIR: Record<Dir, { dc: number; dr: number; arrow: string }> = {
  h: { dc: -1, dr: 0, arrow: '←' },
  l: { dc: 1, dr: 0, arrow: '→' },
  j: { dc: 0, dr: 1, arrow: '↓' },
  k: { dc: 0, dr: -1, arrow: '↑' },
}
