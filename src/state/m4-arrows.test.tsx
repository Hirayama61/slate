// @vitest-environment jsdom
import { act, cleanup, render, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { useSlateState } from './useSlateState'

beforeEach(() => {
  vi.useFakeTimers()
  window.localStorage.clear()
})
afterEach(() => {
  cleanup()
  vi.runOnlyPendingTimers()
  vi.useRealTimers()
})

function press(init: KeyboardEventInit) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', init))
  })
}

// 仕様変更(2026-05-20、ユーザー指示): SSOT 03 §5 のトグル削除挙動から、
// 1 マス 1 コンテンツ + 矢印入力後にカーソルを矢印方向へ進める形に再定義。
// 同方向再押しは「矢印そのまま + カーソルだけ進む」、盤外は完全リジェクト、
// sticky 上に z+dir は sticky を矢印で置換。
describe('M4 — placeArrow (post-pivot 2026-05-20)', () => {
  it('zl puts arrow on current cell and advances cursor 1 step right', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'z' })
    expect(result.current.pendingBuf).toBe('z')
    press({ key: 'l' })
    expect(result.current.layers[0].arrows).toEqual([
      { fromCol: 4, fromRow: 4, dir: 'l' },
    ])
    expect(result.current.cursor).toEqual({ col: 5, row: 4 })
  })

  it('re-pressing z+same-direction keeps arrow and only advances cursor', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'z' })
    press({ key: 'l' })
    expect(result.current.layers[0].arrows).toHaveLength(1)
    expect(result.current.cursor).toEqual({ col: 5, row: 4 })
    // 5,4 へ移動済 → ここから z+l: 5,4 升には矢印無し → 新規 arrow + cursor 進む
    // ではなく、ここで再度元の升 4,4 に戻して同方向押下を検証する
    press({ key: 'h' })
    expect(result.current.cursor).toEqual({ col: 4, row: 4 })
    press({ key: 'z' })
    press({ key: 'l' })
    expect(result.current.layers[0].arrows).toEqual([
      { fromCol: 4, fromRow: 4, dir: 'l' },
    ])
    expect(result.current.cursor).toEqual({ col: 5, row: 4 })
  })

  // 1 マス 1 矢印原則のため「同じ升に 4 方向」は構造的に存在しない。
  // 各方向が単独で正しく置けることを 4 ケースで確認する。
  it.each([
    ['h', { col: 3, row: 4 }],
    ['j', { col: 4, row: 5 }],
    ['k', { col: 4, row: 3 }],
    ['l', { col: 5, row: 4 }],
  ] as const)('z+%s places arrow {4,4,%s} and advances cursor', (d, after) => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'z' })
    press({ key: d })
    expect(result.current.layers[0].arrows).toEqual([
      { fromCol: 4, fromRow: 4, dir: d },
    ])
    expect(result.current.cursor).toEqual(after)
  })

  it('arrow whose target is out of bounds is rejected (no arrow, cursor stays)', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'g' })
    press({ key: 'g' })
    expect(result.current.cursor).toEqual({ col: 0, row: 0 })
    press({ key: 'z' })
    press({ key: 'h' })
    expect(result.current.layers[0].arrows).toEqual([])
    expect(result.current.cursor).toEqual({ col: 0, row: 0 })
    expect(result.current.message).toBe('out of bounds')
  })

  it('z+dir on cell with sticky places arrow on neighbor (sticky preserved)', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'i' })
    act(() => { result.current.setEditBuffer('note') })
    act(() => { result.current.exitInsert(true) })
    expect(result.current.layers[0].cells['4,4']).toEqual({ text: 'note' })
    press({ key: 'z' })
    press({ key: 'l' })
    expect(result.current.layers[0].cells['4,4']).toEqual({ text: 'note' })
    expect(result.current.layers[0].arrows).toEqual([
      { fromCol: 5, fromRow: 4, dir: 'l' },
    ])
    expect(result.current.cursor).toEqual({ col: 5, row: 4 })
  })

  it('z+dir from sticky overwrites neighbor sticky with arrow', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'i' })
    act(() => { result.current.setEditBuffer('A') })
    act(() => { result.current.exitInsert(true) })
    press({ key: 'l' })
    press({ key: 'i' })
    act(() => { result.current.setEditBuffer('B') })
    act(() => { result.current.exitInsert(true) })
    press({ key: 'h' })
    press({ key: 'z' })
    press({ key: 'l' })
    expect(result.current.layers[0].cells['4,4']).toEqual({ text: 'A' })
    expect(result.current.layers[0].cells['5,4']).toBeUndefined()
    expect(result.current.layers[0].arrows).toEqual([
      { fromCol: 5, fromRow: 4, dir: 'l' },
    ])
    expect(result.current.cursor).toEqual({ col: 5, row: 4 })
  })

  it('committing INSERT text on a cell with arrow replaces arrow with sticky', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'z' }); press({ key: 'l' })
    // cursor は 5,4 に進んだ → 4,4 に戻って sticky 入力
    press({ key: 'h' })
    press({ key: 'i' })
    act(() => { result.current.setEditBuffer('overwrite') })
    act(() => { result.current.exitInsert(true) })
    expect(result.current.layers[0].cells['4,4']).toEqual({ text: 'overwrite' })
    expect(result.current.layers[0].arrows).toEqual([])
  })

  it('x (or dd) clears whatever the cell holds (arrow or sticky)', () => {
    const { result } = renderHook(() => useSlateState())
    // 矢印を置く → 戻る → dd で消える
    press({ key: 'z' }); press({ key: 'l' })
    press({ key: 'h' })
    expect(result.current.layers[0].arrows).toHaveLength(1)
    press({ key: 'd' }); press({ key: 'd' })
    expect(result.current.layers[0].arrows).toEqual([])
  })

  it('placeArrow is undoable', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'z' }); press({ key: 'l' })
    expect(result.current.layers[0].arrows).toHaveLength(1)
    press({ key: 'u' })
    expect(result.current.layers[0].arrows).toEqual([])
  })
})

describe('M4 — Board / Minimap arrow rendering', () => {
  it('Board SVG renders a line + arrowhead marker for the arrow', () => {
    const { container } = render(<App />)
    press({ key: 'z' })
    press({ key: 'l' })
    const boardSvg = container.querySelector('.arrows-svg')
    expect(boardSvg).toBeTruthy()
    expect(boardSvg!.querySelectorAll('line').length).toBe(1)
    expect(boardSvg!.querySelector('marker#ah')).toBeTruthy()
  })

  it('Minimap mm-svg reflects the arrow line', () => {
    const { container } = render(<App />)
    press({ key: 'z' })
    press({ key: 'j' })
    const mmSvg = container.querySelector('.mm-svg')
    expect(mmSvg).toBeTruthy()
    expect(mmSvg!.querySelectorAll('line').length).toBe(1)
  })

  it('Minimap marks cursor cell and occupied cells', () => {
    const { container } = render(<App />)
    press({ key: 'i' })
    const ta = container.querySelector(
      '.focus-editor textarea',
    ) as HTMLTextAreaElement
    act(() => {
      ta.value = 'x'
      ta.dispatchEvent(new Event('input', { bubbles: true }))
    })
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    })
    expect(container.querySelector('.mm-cell.cur')).toBeTruthy()
  })
})
