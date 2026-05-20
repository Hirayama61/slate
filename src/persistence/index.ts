export { DEFAULT_DOC_KEY, createLocalStorageAdapter } from './localStorageAdapter'
export { DEFAULT_FILE, createTauriFsAdapter } from './tauriFsAdapter'
export { debounce } from './debounce'
export type { Debounced } from './debounce'
export type { PersistedState, PersistenceAdapter } from './types'

import { isTauri } from '@tauri-apps/api/core'
import { createLocalStorageAdapter } from './localStorageAdapter'
import { createTauriFsAdapter } from './tauriFsAdapter'
import type { PersistenceAdapter } from './types'

// import.meta.env で固定スイッチせず runtime 検出にしている理由:
// 同一の Vite ビルド成果物を Tauri shell に dist として載せるため、
// ビルド時に Tauri/Web を分岐すると2系統ビルドが必要になる。
// 公式 `isTauri()` だけだと Tauri 2 のバージョンによって `window.isTauri`
// が未注入のケースがあり false negative になることが確認されたため、内部
// global(`__TAURI_INTERNALS__` / Tauri 1 の `__TAURI__`)も合わせて確認する。
function inTauriRuntime(): boolean {
  if (typeof window === 'undefined') return false
  if (isTauri()) return true
  const w = window as unknown as Record<string, unknown>
  return '__TAURI_INTERNALS__' in w || '__TAURI__' in w
}

export function createDefaultAdapter(): PersistenceAdapter {
  return inTauriRuntime() ? createTauriFsAdapter() : createLocalStorageAdapter()
}
