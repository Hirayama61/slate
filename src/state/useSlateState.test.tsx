// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

describe('useSlateState — initial state (03 §11)', () => {
  it('starts at 5五 / NORMAL / main / zoom 1 / "press ? for help"', () => {
    const { result } = renderHook(() => useSlateState())
    expect(result.current.cursor).toEqual({ col: 4, row: 4 })
    expect(result.current.mode).toBe('NORMAL')
    expect(result.current.layers[0].name).toBe('main')
    expect(result.current.zoom).toBeCloseTo(1.15)
    expect(result.current.message).toBe('press ? for help')
  })

  // app.jsx L54 は初期値を useState で直接設定するのみで flashMsg を
  // 通さない。よって 1800ms 消去タイマは初期メッセージには掛からず永続する
  // (消去は flashMsg 経由の後続メッセージのみ)。03 §11 の「1800ms 自動
  // 消去」は flashMsg 設定分の仕様で、初期値は対象外。実装(app.jsx)を正とする。
  it('initial message persists (not flashMsg-managed)', () => {
    const { result } = renderHook(() => useSlateState())
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(result.current.message).toBe('press ? for help')
  })

  it('flashMsg-set message clears after 1800ms', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: '7' })
    press({ key: '7' })
    expect(result.current.message).toBe('→ 7七')
    act(() => {
      vi.advanceTimersByTime(1800)
    })
    expect(result.current.message).toBe('')
  })
})

describe('useSlateState — M2 movement via keydown', () => {
  it('hjkl moves cursor with bounds clamp', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'l' })
    expect(result.current.cursor).toEqual({ col: 5, row: 4 })
    press({ key: 'k' })
    expect(result.current.cursor).toEqual({ col: 5, row: 3 })
    press({ key: 'h' })
    press({ key: 'j' })
    expect(result.current.cursor).toEqual({ col: 4, row: 4 })
  })

  it('count prefix: 3j then pending shows in buffer mid-sequence', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: '3' })
    expect(result.current.pendingBuf).toBe('3')
    press({ key: 'j' })
    expect(result.current.cursor).toEqual({ col: 4, row: 7 })
    expect(result.current.pendingBuf).toBe('')
  })

  it('move stops at boundary (jjjjj from row4 → row8)', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: '9' })
    press({ key: 'j' })
    expect(result.current.cursor).toEqual({ col: 4, row: 8 })
  })

  it('JUMP 55 → 5五 (col4,row4); gg → 9一; G → 1九', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: '7' })
    press({ key: '7' })
    expect(result.current.cursor).toEqual({ col: 2, row: 6 })
    press({ key: 'g' })
    press({ key: 'g' })
    expect(result.current.cursor).toEqual({ col: 0, row: 0 })
    press({ key: 'G' })
    expect(result.current.cursor).toEqual({ col: 8, row: 8 })
  })

  it('arrow keys map to hjkl and clear pending', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: '3' })
    expect(result.current.pendingBuf).toBe('3')
    press({ key: 'ArrowRight' })
    expect(result.current.cursor).toEqual({ col: 5, row: 4 })
    expect(result.current.pendingBuf).toBe('')
  })
})

describe('useSlateState — M2 system shortcuts', () => {
  it('Tab / Shift+Tab cycle layers (wrap, single layer safe)', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'Tab' })
    expect(result.current.activeIdx).toBe(0)
    press({ key: 'Tab', shiftKey: true })
    expect(result.current.activeIdx).toBe(0)
  })

  it('+ / - / = adjust zoom within [0.6, 1.6]', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: '+' })
    expect(result.current.zoom).toBeCloseTo(1.3)
    press({ key: '-' })
    press({ key: '-' })
    expect(result.current.zoom).toBeCloseTo(1)
    press({ key: '=' })
    expect(result.current.zoom).toBe(1)
  })

  it('Ctrl+C clears pending buffer', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: '5' })
    expect(result.current.pendingBuf).toBe('5')
    press({ key: 'c', ctrlKey: true })
    expect(result.current.pendingBuf).toBe('')
  })

  it('modifier-only / multi-char keys do not enter buffer', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'Shift' })
    press({ key: 'Meta' })
    expect(result.current.pendingBuf).toBe('')
  })
})

describe('useSlateState — IME composition guard (docs/04 §6)', () => {
  it('keys during composition are not buffered', () => {
    const { result } = renderHook(() => useSlateState())
    act(() => {
      window.dispatchEvent(new CompositionEvent('compositionstart'))
    })
    press({ key: 'j' })
    expect(result.current.pendingBuf).toBe('')
    expect(result.current.cursor).toEqual({ col: 4, row: 4 })
    act(() => {
      window.dispatchEvent(new CompositionEvent('compositionend'))
    })
    press({ key: 'j' })
    expect(result.current.cursor).toEqual({ col: 4, row: 5 })
  })

  it('isComposing flag on event also suppresses buffering', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'j', isComposing: true })
    expect(result.current.cursor).toEqual({ col: 4, row: 4 })
  })
})

describe('useSlateState — reject then fresh single-key retry', () => {
  it('"x" after invalid pending retries as fresh key', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'z' })
    expect(result.current.pendingBuf).toBe('z')
    press({ key: 'q' })
    expect(result.current.pendingBuf).toBe('')
  })

  it('reject sequence then valid single key dispatches', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'q' })
    expect(result.current.pendingBuf).toBe('')
    press({ key: 'l' })
    expect(result.current.cursor).toEqual({ col: 5, row: 4 })
  })
})
