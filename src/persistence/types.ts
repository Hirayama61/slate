import type { Layer } from '../state/types'

// 永続化対象は AppState のサブセット。03 §11 永続化 /
// docs/04 §9 / README L411-413(`{ layers, activeIdx }`)+ L256
// (Persist last zoom across sessions)に従い zoom も含める。
export interface PersistedState {
  layers: Layer[]
  activeIdx: number
  zoom: number
}

// 永続化アダプタの抽象 I/F。Web は localStorage、Tauri は plugin-fs。
// plugin-fs は async only(@tauri-apps/plugin-fs)のため I/F は Promise を返す。
// docKey を引数化し将来のマルチドキュメント(docs/04 §9)を阻害しない。
export interface PersistenceAdapter {
  load(docKey?: string): Promise<PersistedState | null>
  // 全 mutation 後に debounce ~300ms で呼ぶ(03 §11 / docs/04 §9)。
  // 戻り値は fire-and-forget。書き込みエラーはアダプタ内部で黙殺する。
  save(state: PersistedState, docKey?: string): void | Promise<void>
}
