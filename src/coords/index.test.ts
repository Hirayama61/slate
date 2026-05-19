import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  ARABIC_DIGITS,
  DIR,
  KANJI_DIGITS,
  cellKey,
  colToSuji,
  coordKanji,
  coordStr,
  danToRow,
  inBounds,
  parseKey,
  rowToDan,
  sujiToCol,
} from './index'

describe('coords — round-trip properties', () => {
  it('sujiToCol ∘ colToSuji is identity over col 0..8', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 8 }), (col) => {
        expect(sujiToCol(colToSuji(col))).toBe(col)
      }),
    )
  })

  it('danToRow ∘ rowToDan is identity over row 0..8', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 8 }), (row) => {
        expect(danToRow(rowToDan(row))).toBe(row)
      }),
    )
  })

  it('colToSuji ∘ sujiToCol is identity over suji 1..9', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 9 }), (suji) => {
        expect(colToSuji(sujiToCol(suji))).toBe(suji)
      }),
    )
  })

  it('rowToDan ∘ danToRow is identity over dan 1..9', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 9 }), (dan) => {
        expect(rowToDan(danToRow(dan))).toBe(dan)
      }),
    )
  })

  it('parseKey ∘ cellKey is identity over 0..8 pairs', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 8 }),
        fc.integer({ min: 0, max: 8 }),
        (col, row) => {
          expect(parseKey(cellKey(col, row))).toEqual({ col, row })
        },
      ),
    )
  })
})

describe('coords — known values', () => {
  it('colToSuji / rowToDan endpoints', () => {
    expect(colToSuji(0)).toBe(9)
    expect(colToSuji(8)).toBe(1)
    expect(rowToDan(0)).toBe(1)
    expect(rowToDan(8)).toBe(9)
  })

  it('coordStr', () => {
    expect(coordStr(4, 4)).toBe('5五')
    expect(coordStr(0, 0)).toBe('9一')
    expect(coordStr(8, 8)).toBe('1九')
  })

  it('coordKanji', () => {
    expect(coordKanji(4, 4)).toEqual({ suji: '5', dan: '五' })
    expect(coordKanji(0, 0)).toEqual({ suji: '9', dan: '一' })
  })

  it('digit tables', () => {
    expect(KANJI_DIGITS).toEqual([
      '一', '二', '三', '四', '五', '六', '七', '八', '九',
    ])
    expect(ARABIC_DIGITS).toEqual([
      '1', '2', '3', '4', '5', '6', '7', '8', '9',
    ])
  })
})

describe('coords — inBounds boundaries', () => {
  it('edges', () => {
    expect(inBounds(0, 0)).toBe(true)
    expect(inBounds(8, 8)).toBe(true)
    expect(inBounds(-1, 0)).toBe(false)
    expect(inBounds(0, -1)).toBe(false)
    expect(inBounds(9, 0)).toBe(false)
    expect(inBounds(0, 9)).toBe(false)
  })

  it('property: exactly 0..8 × 0..8 is in bounds', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -3, max: 12 }),
        fc.integer({ min: -3, max: 12 }),
        (col, row) => {
          const expected = col >= 0 && col < 9 && row >= 0 && row < 9
          expect(inBounds(col, row)).toBe(expected)
        },
      ),
    )
  })
})

describe('coords — DIR', () => {
  it('fixed deltas and arrow glyphs', () => {
    expect(DIR.h).toEqual({ dc: -1, dr: 0, arrow: '←' })
    expect(DIR.l).toEqual({ dc: 1, dr: 0, arrow: '→' })
    expect(DIR.j).toEqual({ dc: 0, dr: 1, arrow: '↓' })
    expect(DIR.k).toEqual({ dc: 0, dr: -1, arrow: '↑' })
  })
})
