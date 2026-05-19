import type { Layer } from '../state/types'

// 永続化対象は AppState のサブセット。03 §11 永続化 /
// docs/04 §9 / README L411-413(`{ layers, activeIdx }`)+ L256
// (Persist last zoom across sessions)に従い zoom も含める。
export interface PersistedState {
  layers: Layer[]
  activeIdx: number
  zoom: number
}

// 永続化アダプタの抽象 I/F。Web 段階は localStorage 実装(既定)。
// M8 で Tauri FS `.slate.json` 実装に差し替え可能。docKey を引数化し
// 将来のマルチドキュメント(docs/04 §9)を阻害しない。
export interface PersistenceAdapter {
  load(docKey?: string): PersistedState | null
  // 全 mutation 後に debounce ~300ms で呼ぶ(03 §11 / docs/04 §9)。
  save(state: PersistedState, docKey?: string): void
}
