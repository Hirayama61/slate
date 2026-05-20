// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PersistedState, PersistenceAdapter } from '../persistence'
import { useSlateState } from './useSlateState'

const DEV_HOOK_NAMES = [
  '__demoLoad',
  '__setCursor',
  '__setMode',
  '__setEditBuffer',
  '__setZoom',
  '__setShowHelp',
  '__setShowExport',
  '__resetAll',
] as const

beforeEach(() => {
  vi.useFakeTimers()
  window.localStorage.clear()
})
afterEach(() => {
  cleanup()
  for (const n of DEV_HOOK_NAMES) {
    delete (window as unknown as Record<string, unknown>)[n]
  }
  vi.runOnlyPendingTimers()
  vi.useRealTimers()
})

function nullAdapter(): PersistenceAdapter {
  return {
    load: async () => null,
    save: vi.fn((_s: PersistedState) => {}),
  }
}

async function flushRestore() {
  await act(async () => {
    await Promise.resolve()
  })
}

describe('M8 — dev/screenshot hook gate (03 §12)', () => {
  it('exposes all 8 hooks on window while mounted under DEV (vitest default)', async () => {
    expect(import.meta.env.DEV).toBe(true)
    renderHook(() => useSlateState(nullAdapter()))
    await flushRestore()
    const w = window as unknown as Record<string, unknown>
    for (const n of DEV_HOOK_NAMES) {
      expect(typeof w[n]).toBe('function')
    }
  })

  it('removes hooks on unmount', async () => {
    const h = renderHook(() => useSlateState(nullAdapter()))
    await flushRestore()
    h.unmount()
    const w = window as unknown as Record<string, unknown>
    for (const n of DEV_HOOK_NAMES) {
      expect(w[n]).toBeUndefined()
    }
  })

  it('__setCursor and __demoLoad mutate state', async () => {
    const { result } = renderHook(() => useSlateState(nullAdapter()))
    await flushRestore()
    const w = window as unknown as Record<string, (...a: unknown[]) => void>
    act(() => w.__setCursor(2, 3))
    expect(result.current.cursor).toEqual({ col: 2, row: 3 })
    act(() =>
      w.__demoLoad(
        { '4,4': { text: 'demo' } },
        [{ fromCol: 4, fromRow: 4, dir: 'l' }],
      ),
    )
    expect(result.current.layers[0].cells['4,4']).toEqual({ text: 'demo' })
    expect(result.current.layers[0].arrows).toHaveLength(1)
  })
})
