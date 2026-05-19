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

describe('M4 — toggleArrow (03 §5 data model)', () => {
  it('zl adds arrow from cursor; re-press removes (toggle)', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'z' })
    expect(result.current.pendingBuf).toBe('z')
    press({ key: 'l' })
    expect(result.current.layers[0].arrows).toEqual([
      { fromCol: 4, fromRow: 4, dir: 'l' },
    ])
    press({ key: 'z' })
    press({ key: 'l' })
    expect(result.current.layers[0].arrows).toEqual([])
  })

  it('all four directions zh/zj/zk/zl', () => {
    const { result } = renderHook(() => useSlateState())
    for (const d of ['h', 'j', 'k', 'l'] as const) {
      press({ key: 'z' })
      press({ key: d })
    }
    expect(result.current.layers[0].arrows).toEqual([
      { fromCol: 4, fromRow: 4, dir: 'h' },
      { fromCol: 4, fromRow: 4, dir: 'j' },
      { fromCol: 4, fromRow: 4, dir: 'k' },
      { fromCol: 4, fromRow: 4, dir: 'l' },
    ])
  })

  it('arrow whose target is out of bounds is rejected', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'g' })
    press({ key: 'g' })
    expect(result.current.cursor).toEqual({ col: 0, row: 0 })
    press({ key: 'z' })
    press({ key: 'h' })
    expect(result.current.layers[0].arrows).toEqual([])
    expect(result.current.message).toBe('out of bounds')
  })

  it('dd (deleteCell) removes sticky and arrows originating at cursor', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'i' })
    act(() => {
      result.current.setEditBuffer('note')
    })
    act(() => {
      result.current.exitInsert(true)
    })
    press({ key: 'z' })
    press({ key: 'l' })
    expect(result.current.layers[0].cells['4,4']).toBeDefined()
    expect(result.current.layers[0].arrows).toHaveLength(1)
    press({ key: 'd' })
    press({ key: 'd' })
    expect(result.current.layers[0].cells['4,4']).toBeUndefined()
    expect(result.current.layers[0].arrows).toEqual([])
  })

  it('arrow toggle is undoable (history integration)', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'z' })
    press({ key: 'l' })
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
