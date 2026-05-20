export { DEFAULT_DOC_KEY, createLocalStorageAdapter } from './localStorageAdapter'
export { DEFAULT_FILE, createTauriFsAdapter } from './tauriFsAdapter'
export { debounce } from './debounce'
export type { Debounced } from './debounce'
export type { PersistedState, PersistenceAdapter } from './types'

import { createLocalStorageAdapter } from './localStorageAdapter'
import { createTauriFsAdapter } from './tauriFsAdapter'
import type { PersistenceAdapter } from './types'

// import.meta.env で固定スイッチせず runtime 検出にしている理由:
// 同一の Vite ビルド成果物を Tauri shell に dist として載せるため、
// ビルド時に Tauri/Web を分岐すると2系統ビルドが必要になる。
// `__TAURI_INTERNALS__` は Tauri 2 が webview に注入する内部 globals。
export function createDefaultAdapter(): PersistenceAdapter {
  if (
    typeof window !== 'undefined' &&
    '__TAURI_INTERNALS__' in window
  ) {
    return createTauriFsAdapter()
  }
  return createLocalStorageAdapter()
}
