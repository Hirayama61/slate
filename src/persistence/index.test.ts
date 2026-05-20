// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Layer } from '../state/types'
import { debounce } from './debounce'
import { DEFAULT_DOC_KEY, createLocalStorageAdapter } from './localStorageAdapter'

const layer = (id: string, text: string): Layer => ({
  id,
  name: id,
  cells: { '4,4': { text } },
  arrows: [{ fromCol: 4, fromRow: 4, dir: 'l' }],
})

beforeEach(() => {
  window.localStorage.clear()
})

describe('createLocalStorageAdapter — round trip', () => {
  it('save then load returns equivalent persisted state', async () => {
    const a = createLocalStorageAdapter()
    const state = { layers: [layer('L1', 'hi')], activeIdx: 0, zoom: 1.3 }
    a.save(state)
    expect(await a.load()).toEqual(state)
  })

  it('persists only layers/activeIdx/zoom', () => {
    const a = createLocalStorageAdapter()
    a.save({
      layers: [layer('L1', 'x')],
      activeIdx: 0,
      zoom: 1,
      // @ts-expect-error extra fields must be dropped
      cursor: { col: 1, row: 2 },
      mode: 'INSERT',
    })
    const raw = JSON.parse(
      window.localStorage.getItem(DEFAULT_DOC_KEY) as string,
    )
    expect(Object.keys(raw).sort()).toEqual(['activeIdx', 'layers', 'zoom'])
  })

  it('uses a custom docKey when provided (multi-doc ready)', async () => {
    const a = createLocalStorageAdapter()
    const state = { layers: [layer('L1', 'a')], activeIdx: 0, zoom: 1 }
    a.save(state, 'slate:doc:other')
    expect(await a.load()).toBeNull()
    expect(await a.load('slate:doc:other')).toEqual(state)
  })
})

describe('createLocalStorageAdapter — corrupt / out-of-range fallback', () => {
  it('returns null for absent key', async () => {
    expect(await createLocalStorageAdapter().load()).toBeNull()
  })

  it('returns null for invalid JSON', async () => {
    window.localStorage.setItem(DEFAULT_DOC_KEY, '{ not json')
    expect(await createLocalStorageAdapter().load()).toBeNull()
  })

  it('returns null for empty / non-array layers', async () => {
    const a = createLocalStorageAdapter()
    window.localStorage.setItem(
      DEFAULT_DOC_KEY,
      JSON.stringify({ layers: [], activeIdx: 0, zoom: 1 }),
    )
    expect(await a.load()).toBeNull()
    window.localStorage.setItem(
      DEFAULT_DOC_KEY,
      JSON.stringify({ layers: 'x', activeIdx: 0, zoom: 1 }),
    )
    expect(await a.load()).toBeNull()
  })

  it('returns null for structurally invalid layer/cell/arrow', async () => {
    const a = createLocalStorageAdapter()
    window.localStorage.setItem(
      DEFAULT_DOC_KEY,
      JSON.stringify({
        layers: [{ id: 'L', name: 'n', cells: { '0,0': {} }, arrows: [] }],
        activeIdx: 0,
        zoom: 1,
      }),
    )
    expect(await a.load()).toBeNull()
    window.localStorage.setItem(
      DEFAULT_DOC_KEY,
      JSON.stringify({
        layers: [
          {
            id: 'L',
            name: 'n',
            cells: {},
            arrows: [{ fromCol: 0, fromRow: 0, dir: 'x' }],
          },
        ],
        activeIdx: 0,
        zoom: 1,
      }),
    )
    expect(await a.load()).toBeNull()
  })

  it('clamps out-of-range activeIdx to 0 and zoom into [0.6,1.6]', async () => {
    const a = createLocalStorageAdapter()
    window.localStorage.setItem(
      DEFAULT_DOC_KEY,
      JSON.stringify({ layers: [layer('L', 'a')], activeIdx: 9, zoom: 99 }),
    )
    expect(await a.load()).toEqual({
      layers: [layer('L', 'a')],
      activeIdx: 0,
      zoom: 1.6,
    })
    window.localStorage.setItem(
      DEFAULT_DOC_KEY,
      JSON.stringify({ layers: [layer('L', 'a')], activeIdx: -1, zoom: 0.1 }),
    )
    expect((await a.load())?.zoom).toBe(0.6)
    window.localStorage.setItem(
      DEFAULT_DOC_KEY,
      JSON.stringify({
        layers: [layer('L', 'a')],
        activeIdx: 0,
        zoom: 'big',
      }),
    )
    expect((await a.load())?.zoom).toBe(1)
  })

  it('save swallows quota / write errors (best-effort)', () => {
    const a = createLocalStorageAdapter()
    const spy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('QuotaExceeded')
      })
    expect(() =>
      a.save({ layers: [layer('L', 'a')], activeIdx: 0, zoom: 1 }),
    ).not.toThrow()
    spy.mockRestore()
  })
})

describe('debounce', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('invokes once after the delay with the latest args', () => {
    const fn = vi.fn()
    const d = debounce(fn, 300)
    d(1)
    d(2)
    d(3)
    expect(fn).not.toHaveBeenCalled()
    vi.advanceTimersByTime(299)
    expect(fn).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(fn).toHaveBeenCalledTimes(1)
    expect(fn).toHaveBeenCalledWith(3)
  })

  it('flush runs pending immediately; cancel discards it', () => {
    const fn = vi.fn()
    const d = debounce(fn, 300)
    d('a')
    d.flush()
    expect(fn).toHaveBeenCalledWith('a')
    d('b')
    d.cancel()
    vi.advanceTimersByTime(500)
    expect(fn).toHaveBeenCalledTimes(1)
  })
})
