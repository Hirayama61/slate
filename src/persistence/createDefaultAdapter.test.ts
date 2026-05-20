// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { createDefaultAdapter } from './index'
import { DEFAULT_DOC_KEY } from './localStorageAdapter'

const TAURI_GLOBAL = '__TAURI_INTERNALS__' as const

afterEach(() => {
  delete (window as unknown as Record<string, unknown>)[TAURI_GLOBAL]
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

  it('returns the tauri-fs adapter when __TAURI_INTERNALS__ is present', async () => {
    ;(window as unknown as Record<string, unknown>)[TAURI_GLOBAL] = {}
    const a = createDefaultAdapter()
    expect(await a.load()).toBeNull()
  })
})
