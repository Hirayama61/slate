// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { cellKey } from '../coords'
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

describe('M3 — INSERT enter / exit via hook', () => {
  it('i enters INSERT with empty buffer; Esc-commit empty trims away', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'i' })
    expect(result.current.mode).toBe('INSERT')
    expect(result.current.editBuffer).toBe('')
    act(() => {
      result.current.setEditBuffer('   ')
    })
    act(() => {
      result.current.exitInsert(true)
    })
    expect(result.current.mode).toBe('NORMAL')
    expect(result.current.layers[0].cells[cellKey(4, 4)]).toBeUndefined()
  })

  it('commit non-empty writes sticky at cursor cell', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'i' })
    act(() => {
      result.current.setEditBuffer('hello\nworld')
    })
    act(() => {
      result.current.exitInsert(true)
    })
    expect(result.current.layers[0].cells['4,4']).toEqual({
      text: 'hello\nworld',
    })
  })

  it('a behaves identically to i', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'a' })
    expect(result.current.mode).toBe('INSERT')
  })

  it('re-entering INSERT preloads existing text', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'i' })
    act(() => {
      result.current.setEditBuffer('first')
    })
    act(() => {
      result.current.exitInsert(true)
    })
    press({ key: 'i' })
    expect(result.current.editBuffer).toBe('first')
  })

  it('exitInsert(false) discards without writing', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'i' })
    act(() => {
      result.current.setEditBuffer('discard me')
    })
    act(() => {
      result.current.exitInsert(false)
    })
    expect(result.current.layers[0].cells['4,4']).toBeUndefined()
    expect(result.current.mode).toBe('NORMAL')
  })

  it('x deletes sticky text at cursor (deleteSticky)', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'i' })
    act(() => {
      result.current.setEditBuffer('note')
    })
    act(() => {
      result.current.exitInsert(true)
    })
    expect(result.current.layers[0].cells['4,4']).toBeDefined()
    press({ key: 'x' })
    expect(result.current.layers[0].cells['4,4']).toBeUndefined()
  })

  it('Enter on a cell enters INSERT (app.jsx parity)', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'Enter' })
    expect(result.current.mode).toBe('INSERT')
  })
})

describe('M3 — FocusEditor UI (03 §1.2)', () => {
  it('renders on INSERT, autofocus, caret at end, commit on Esc', () => {
    const { container } = render(<App />)
    press({ key: 'i' })
    expect(container.querySelector('.status .mode')?.textContent).toBe(
      '–– INSERT ––',
    )
    const ta = container.querySelector(
      '.focus-editor textarea',
    ) as HTMLTextAreaElement
    expect(ta).toBeTruthy()
    expect(ta.placeholder).toBe('付箋の内容を入力…  (Esc で保存)')
    expect(document.activeElement).toBe(ta)

    act(() => {
      fireEvent.change(ta, { target: { value: 'abc' } })
    })
    expect(ta.selectionStart).toBe(ta.value.length)

    act(() => {
      fireEvent.keyDown(ta, { key: 'Escape' })
    })
    expect(container.querySelector('.focus-overlay')).toBeNull()
    expect(container.querySelector('.sticky')?.textContent).toBe('abc')
  })

  it('Cmd/Ctrl+Enter commits; Tab is prevented', () => {
    const { container } = render(<App />)
    press({ key: 'i' })
    const ta = container.querySelector(
      '.focus-editor textarea',
    ) as HTMLTextAreaElement
    act(() => {
      fireEvent.change(ta, { target: { value: 'viaCmd' } })
    })
    const tabEvt = fireEvent.keyDown(ta, { key: 'Tab' })
    expect(tabEvt).toBe(false)
    act(() => {
      fireEvent.keyDown(ta, { key: 'Enter', metaKey: true })
    })
    expect(container.querySelector('.sticky')?.textContent).toBe('viaCmd')
  })

  it('backdrop click commits and exits', () => {
    const { container } = render(<App />)
    press({ key: 'i' })
    const ta = container.querySelector(
      '.focus-editor textarea',
    ) as HTMLTextAreaElement
    act(() => {
      fireEvent.change(ta, { target: { value: 'bd' } })
    })
    const overlay = container.querySelector('.focus-overlay') as HTMLElement
    act(() => {
      fireEvent.click(overlay)
    })
    expect(container.querySelector('.sticky')?.textContent).toBe('bd')
    expect(container.querySelector('.focus-overlay')).toBeNull()
  })

  it('clicking editor body does not commit (stopPropagation)', () => {
    const { container } = render(<App />)
    press({ key: 'i' })
    const editor = container.querySelector('.focus-editor') as HTMLElement
    act(() => {
      fireEvent.click(editor)
    })
    expect(container.querySelector('.focus-overlay')).toBeTruthy()
  })
})
