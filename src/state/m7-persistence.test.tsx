// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PersistedState, PersistenceAdapter } from '../persistence'
import { createLocalStorageAdapter } from '../persistence'
import type { Layer } from './types'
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

const layer = (id: string, text: string): Layer => ({
  id,
  name: id,
  cells: { '4,4': { text } },
  arrows: [],
})

function fakeAdapter(initial: PersistedState | null) {
  const store: { value: PersistedState | null } = { value: initial }
  const adapter: PersistenceAdapter = {
    load: async () => store.value,
    save: vi.fn((s: PersistedState) => {
      store.value = s
    }),
  }
  return { adapter, store }
}

// adapter.load は plugin-fs に合わせ async。restoredRef ガードも非同期に
// セットされるため、renderHook 直後に microtask を 1 ティック流して
// 復元完了 / restoredRef=true まで進める。
async function flushRestore() {
  await act(async () => {
    await Promise.resolve()
  })
}

describe('M7 — restore on init', () => {
  it('restores layers/activeIdx/zoom from adapter', async () => {
    const { adapter } = fakeAdapter({
      layers: [layer('Lmain', 'first'), layer('L2', 'second')],
      activeIdx: 1,
      zoom: 1.3,
    })
    const { result } = renderHook(() => useSlateState(adapter))
    await flushRestore()
    expect(result.current.layers).toHaveLength(2)
    expect(result.current.layers[1].cells['4,4']).toEqual({ text: 'second' })
    expect(result.current.activeIdx).toBe(1)
    expect(result.current.zoom).toBe(1.3)
  })

  it('falls back to default main when adapter returns null', async () => {
    const { adapter } = fakeAdapter(null)
    const { result } = renderHook(() => useSlateState(adapter))
    await flushRestore()
    expect(result.current.layers).toHaveLength(1)
    expect(result.current.layers[0].name).toBe('main')
    expect(result.current.layers[0].cells).toEqual({})
    expect(result.current.activeIdx).toBe(0)
    expect(result.current.zoom).toBeCloseTo(1.15)
  })

  it('corrupt localStorage falls back to default (via real adapter)', async () => {
    window.localStorage.setItem('slate:doc:default', '{ broken')
    const { result } = renderHook(() =>
      useSlateState(createLocalStorageAdapter()),
    )
    await flushRestore()
    expect(result.current.layers).toHaveLength(1)
    expect(result.current.layers[0].name).toBe('main')
  })
})

describe('M7 — debounced auto-save (~300ms)', () => {
  it('saves once ~300ms after a mutation with persisted subset', async () => {
    const { adapter, store } = fakeAdapter(null)
    const { result } = renderHook(() => useSlateState(adapter))
    await flushRestore()
    ;(adapter.save as ReturnType<typeof vi.fn>).mockClear()

    press({ key: 'i' })
    act(() => {
      result.current.setEditBuffer('hello')
    })
    act(() => {
      result.current.exitInsert(true)
    })
    expect(adapter.save).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(adapter.save).toHaveBeenCalledTimes(1)
    expect(store.value).toMatchObject({
      activeIdx: 0,
      zoom: 1.15,
    })
    expect(store.value!.layers[0].cells['4,4']).toEqual({ text: 'hello' })
    expect(Object.keys(store.value as object).sort()).toEqual([
      'activeIdx',
      'layers',
      'zoom',
    ])
  })

  it('coalesces rapid mutations into a single debounced save', async () => {
    const { adapter } = fakeAdapter(null)
    const { result } = renderHook(() => useSlateState(adapter))
    await flushRestore()
    ;(adapter.save as ReturnType<typeof vi.fn>).mockClear()

    press({ key: 'l' })
    press({ key: 'h' })
    press({ key: 'j' })
    press({ key: '+' })
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect((adapter.save as ReturnType<typeof vi.fn>).mock.calls.length).toBe(
      1,
    )
    void result
  })

  it('persists zoom changes so they survive a reload', async () => {
    const { adapter, store } = fakeAdapter(null)
    const first = renderHook(() => useSlateState(adapter))
    await flushRestore()
    press({ key: '+' })
    press({ key: '+' })
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(store.value!.zoom).toBeCloseTo(1.45)
    void first

    cleanup()
    const second = renderHook(() => useSlateState(adapter))
    await flushRestore()
    expect(second.result.current.zoom).toBeCloseTo(1.45)
  })

  it('arrow + layer ops round-trip through persistence', async () => {
    const { adapter, store } = fakeAdapter(null)
    const { result } = renderHook(() => useSlateState(adapter))
    await flushRestore()
    press({ key: 'z' })
    press({ key: 'l' })
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(store.value!.layers[0].arrows).toEqual([
      { fromCol: 4, fromRow: 4, dir: 'l' },
    ])

    cleanup()
    const reloaded = renderHook(() => useSlateState(adapter))
    await flushRestore()
    expect(reloaded.result.current.layers[0].arrows).toHaveLength(1)
    void result
  })
})
