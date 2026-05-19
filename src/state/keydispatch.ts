import { matchBuffer } from '../key-engine'
import type { Command } from '../key-engine/types'
import type { AppState } from './types'

export interface KeyDispatchDeps {
  stateRef: { current: AppState }
  isComposingRef: { current: boolean }
  setShowHelp: (v: boolean) => void
  setShowExport: (v: boolean) => void
  setMode: (m: AppState['mode']) => void
  setCmdValue: (v: string) => void
  setPendingBuf: (v: string) => void
  setZoom: (fn: (z: number) => number) => void
  doRedo: () => void
  cycleLayer: (delta: number) => void
  moveCursor: (dir: 'h' | 'j' | 'k' | 'l', count?: number) => void
  enterInsert: () => void
  dispatch: (cmd: Command) => void
  flashMsg: (m: string) => void
}

const ZOOM_MIN = 0.6
const ZOOM_MAX = 1.6
const ZOOM_STEP = 0.15

const ARROW_MAP: Record<string, 'h' | 'j' | 'k' | 'l'> = {
  ArrowLeft: 'h',
  ArrowDown: 'j',
  ArrowUp: 'k',
  ArrowRight: 'l',
}

export function createKeyHandler(deps: KeyDispatchDeps) {
  const {
    stateRef,
    isComposingRef,
    setShowHelp,
    setShowExport,
    setMode,
    setCmdValue,
    setPendingBuf,
    setZoom,
    doRedo,
    cycleLayer,
    moveCursor,
    enterInsert,
    dispatch,
    flashMsg,
  } = deps

  return function onKey(e: KeyboardEvent) {
    const cur = stateRef.current

    if (e.key === 'Escape') {
      if (cur.showHelp) {
        e.preventDefault()
        setShowHelp(false)
        return
      }
      if (cur.showExport) {
        e.preventDefault()
        setShowExport(false)
        return
      }
    }
    if (cur.showHelp || cur.showExport) return

    if (cur.mode === 'INSERT') {
      return
    }

    if (cur.mode === 'COMMAND' || cur.mode === 'SEARCH') {
      if (e.key === 'Escape') {
        e.preventDefault()
        setMode('NORMAL')
        setCmdValue('')
      }
      return
    }

    if ((e.metaKey || e.ctrlKey) && (e.key === 'r' || e.key === 'R')) {
      e.preventDefault()
      doRedo()
      return
    }
    if (e.ctrlKey && e.key === 'c') {
      setPendingBuf('')
      return
    }
    if (e.key === 'Tab') {
      e.preventDefault()
      cycleLayer(e.shiftKey ? -1 : 1)
      return
    }
    if (e.key === '+' || (e.key === '=' && e.shiftKey)) {
      e.preventDefault()
      setZoom((z) => {
        const nz = Math.min(ZOOM_MAX, +(z + ZOOM_STEP).toFixed(2))
        flashMsg(`zoom ${Math.round(nz * 100)}%`)
        return nz
      })
      return
    }
    if (e.key === '-') {
      e.preventDefault()
      setZoom((z) => {
        const nz = Math.max(ZOOM_MIN, +(z - ZOOM_STEP).toFixed(2))
        flashMsg(`zoom ${Math.round(nz * 100)}%`)
        return nz
      })
      return
    }
    if (e.key === '=') {
      e.preventDefault()
      setZoom(() => 1)
      flashMsg('zoom 100%')
      return
    }
    const mapped = ARROW_MAP[e.key]
    if (mapped) {
      e.preventDefault()
      moveCursor(mapped, 1)
      setPendingBuf('')
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      enterInsert()
      return
    }

    if (e.metaKey || e.ctrlKey || e.altKey) return

    const k = e.key
    if (k.length !== 1) return

    // IME 変換中(日本語付箋入力)は確定文字列が 1 文字 keydown として
    // NORMAL バッファに誤投入されるのを抑止する(docs/04 §6 リスク対策)。
    // app.jsx には無い追加。これ以外の挙動は app.jsx 逐語。
    if (isComposingRef.current || e.isComposing) return

    e.preventDefault()

    const nextBuf = cur.pendingBuf + k
    const res = matchBuffer(nextBuf)

    if (res.kind === 'done') {
      setPendingBuf('')
      dispatch(res.cmd)
    } else if (res.kind === 'pending') {
      setPendingBuf(nextBuf)
    } else {
      setPendingBuf('')
      const fresh = matchBuffer(k)
      if (fresh.kind === 'done') dispatch(fresh.cmd)
      else if (fresh.kind === 'pending') setPendingBuf(k)
    }
  }
}
