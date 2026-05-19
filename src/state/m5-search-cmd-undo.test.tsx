// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook } from '@testing-library/react'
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

type Hook = { current: ReturnType<typeof useSlateState> }

// submitCmd は mode(COMMAND/SEARCH)依存で runCommand/runSearch を呼ぶ。
// また stateRef は render 時更新のため cmdValue セットと submitCmd を同一
// act にまとめると古い値を読む(app.jsx も CmdBar の onChange と onSubmit は
// 別イベント)。: でモード遷移 → 値設定 → submit を別 act に分ける。
function runCmd(result: Hook, value: string) {
  press({ key: ':' })
  act(() => {
    result.current.setCmdValue(value)
  })
  act(() => {
    result.current.submitCmd()
  })
}

function runSearch(result: Hook, value: string) {
  press({ key: '/' })
  act(() => {
    result.current.setCmdValue(value)
  })
  act(() => {
    result.current.submitCmd()
  })
}

function putSticky(
  result: { current: ReturnType<typeof useSlateState> },
  col: number,
  row: number,
  text: string,
) {
  press({ key: String(9 - col) })
  press({ key: String(row + 1) })
  press({ key: 'i' })
  act(() => {
    result.current.setEditBuffer(text)
  })
  act(() => {
    result.current.exitInsert(true)
  })
}

describe('M5 — search (03 §7)', () => {
  it('runSearch finds matches board-order, moves cursor, n/N cycle', () => {
    const { result } = renderHook(() => useSlateState())
    putSticky(result, 1, 1, 'alpha')
    putSticky(result, 6, 6, 'alphabet')

    runSearch(result, 'alpha')
    expect(result.current.searchMatches.length).toBe(2)
    expect(result.current.searchIdx).toBe(0)
    expect(result.current.cursor).toEqual({ col: 1, row: 1 })

    press({ key: 'n' })
    expect(result.current.searchIdx).toBe(1)
    expect(result.current.cursor).toEqual({ col: 6, row: 6 })
    press({ key: 'n' })
    expect(result.current.searchIdx).toBe(0)
    press({ key: 'N' })
    expect(result.current.searchIdx).toBe(1)
  })

  it('no match sets message and searchIdx -1', () => {
    const { result } = renderHook(() => useSlateState())
    runSearch(result, 'zzz')
    expect(result.current.searchMatches).toEqual([])
    expect(result.current.searchIdx).toBe(-1)
    expect(result.current.message).toBe('no match: zzz')
  })
})

describe('M5 — commands (03 §8) incl. aliases', () => {
  it(':layer add / new creates and switches layer', () => {
    const { result } = renderHook(() => useSlateState())
    runCmd(result, 'layer add foo')
    expect(result.current.layers).toHaveLength(2)
    expect(result.current.layers[1].name).toBe('foo')
    expect(result.current.activeIdx).toBe(1)
  })

  it(':layer mv (rename alias) renames active layer', () => {
    const { result } = renderHook(() => useSlateState())
    runCmd(result, 'layer mv renamed')
    expect(result.current.layers[0].name).toBe('renamed')
  })

  it(':layer del refuses to delete the last layer', () => {
    const { result } = renderHook(() => useSlateState())
    runCmd(result, 'layer del')
    expect(result.current.layers).toHaveLength(1)
    expect(result.current.message).toBe('cannot delete last layer')
  })

  it(':layer rm deletes when more than one (alias)', () => {
    const { result } = renderHook(() => useSlateState())
    runCmd(result, 'layer add b')
    runCmd(result, 'layer rm')
    expect(result.current.layers).toHaveLength(1)
  })

  it(':clear empties active layer; :55 jumps; :q no-op; unknown errors', () => {
    const { result } = renderHook(() => useSlateState())
    runCmd(result, '55')
    expect(result.current.cursor).toEqual({ col: 4, row: 4 })
    runCmd(result, 'q')
    expect(result.current.message).toBe('changes are kept automatically')
    runCmd(result, 'bogus')
    expect(result.current.message).toBe("E: unknown command 'bogus'")
  })

  it(':clear empties cells and arrows', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'i' })
    act(() => {
      result.current.setEditBuffer('x')
    })
    act(() => {
      result.current.exitInsert(true)
    })
    press({ key: 'z' })
    press({ key: 'l' })
    runCmd(result, 'clear')
    expect(result.current.layers[0].cells).toEqual({})
    expect(result.current.layers[0].arrows).toEqual([])
    expect(result.current.message).toBe('layer cleared')
  })
})

describe('M5 — yank / paste / dd', () => {
  it('yy then p duplicates sticky to new cursor cell', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'i' })
    act(() => {
      result.current.setEditBuffer('copyme')
    })
    act(() => {
      result.current.exitInsert(true)
    })
    press({ key: 'y' })
    press({ key: 'y' })
    press({ key: 'l' })
    press({ key: 'p' })
    expect(result.current.layers[0].cells['5,4']).toEqual({ text: 'copyme' })
  })

  it('paste with empty clipboard flashes message', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'p' })
    expect(result.current.message).toBe('clipboard empty')
  })
})

describe('M5 — undo / redo (history purefn)', () => {
  it('u undoes and Ctrl+R redoes a sticky edit', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'i' })
    act(() => {
      result.current.setEditBuffer('v1')
    })
    act(() => {
      result.current.exitInsert(true)
    })
    expect(result.current.layers[0].cells['4,4']).toEqual({ text: 'v1' })
    press({ key: 'u' })
    expect(result.current.layers[0].cells['4,4']).toBeUndefined()
    press({ key: 'r', ctrlKey: true })
    expect(result.current.layers[0].cells['4,4']).toEqual({ text: 'v1' })
  })

  it('undo on empty stack flashes "already at oldest"', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'u' })
    expect(result.current.message).toBe('already at oldest')
  })

  it('redo on empty stack flashes "already at newest"', () => {
    const { result } = renderHook(() => useSlateState())
    press({ key: 'r', ctrlKey: true })
    expect(result.current.message).toBe('already at newest')
  })
})

describe('M5 — CmdBar UI wiring', () => {
  it('typing : opens command bar with prompt and submitting runs it', () => {
    const { container } = render(<App />)
    press({ key: ':' })
    const input = container.querySelector('.cmdbar input') as HTMLInputElement
    expect(input).toBeTruthy()
    expect(container.querySelector('.cmdbar .pmpt')?.textContent).toBe(':')
    act(() => {
      fireEvent.change(input, { target: { value: 'layer add zz' } })
    })
    act(() => {
      fireEvent.keyDown(input, { key: 'Enter' })
    })
    const names = Array.from(container.querySelectorAll('.layer .nm')).map(
      (n) => n.textContent,
    )
    expect(names).toContain('zz')
  })

  it('Esc in command mode cancels back to NORMAL', () => {
    const { container } = render(<App />)
    press({ key: '/' })
    expect(container.querySelector('.cmdbar input')).toBeTruthy()
    const input = container.querySelector('.cmdbar input') as HTMLInputElement
    act(() => {
      fireEvent.keyDown(input, { key: 'Escape' })
    })
    expect(container.querySelector('.cmdbar input')).toBeNull()
    expect(container.querySelector('.status .mode')?.textContent).toBe(
      '–– NORMAL ––',
    )
  })
})
