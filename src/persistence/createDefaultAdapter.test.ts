// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { createDefaultAdapter } from './index'
import { DEFAULT_DOC_KEY } from './localStorageAdapter'

// 検出は isTauri() + 内部 globals(__TAURI_INTERNALS__ / __TAURI__) の
// 多重判定。Tauri 2 のバージョンによって window.isTauri が未注入のケースに
// 備えるため。テスト側はどれか一つを立てて Tauri 環境を疑似する。
afterEach(() => {
  const w = window as unknown as Record<string, unknown>
  delete w.isTauri
  delete w.__TAURI_INTERNALS__
  delete w.__TAURI__
})

describe('createDefaultAdapter — runtime environment switch', () => {
  it('returns the localStorage adapter when not running under Tauri', async () => {
    const a = createDefaultAdapter()
    window.localStorage.setItem(
      DEFAULT_DOC_KEY,
      JSON.stringify({
        layers: [{ id: 'L', name: 'main', cells: {}, arrows: [] }],
        activeIdx: 0,
        zoom: 1,
      }),
    )
    const restored = await a.load()
    expect(restored?.layers[0].name).toBe('main')
  })

  it('returns the tauri-fs adapter when window.isTauri is truthy', async () => {
    ;(window as unknown as Record<string, unknown>).isTauri = true
    const a = createDefaultAdapter()
    expect(await a.load()).toBeNull()
  })

  it('returns the tauri-fs adapter when only __TAURI_INTERNALS__ is set', async () => {
    ;(window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {}
    const a = createDefaultAdapter()
    expect(await a.load()).toBeNull()
  })
})
