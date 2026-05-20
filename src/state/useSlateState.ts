import { useCallback, useEffect, useRef, useState } from 'react'
import {
  DIR,
  cellKey,
  danToRow,
  inBounds,
  parseKey,
  sujiToCol,
} from '../coords'
import { KANJI_DIGITS } from '../coords'
import { cloneLayers, popRedo, popUndo, pushHistory as pushHist } from '../history'
import type { Command, Dir } from '../key-engine/types'
import {
  type PersistenceAdapter,
  createDefaultAdapter,
  debounce,
} from '../persistence'
import { freshLayer } from './freshLayer'
import { createKeyHandler } from './keydispatch'
import type { AppState, Layer } from './types'

// 永続化は app.jsx に無い新規機能(03 §11 永続化 / docs/04 §9 /
// README L411-413 `{layers,activeIdx}` + L256 zoom)。M8 で plugin-fs
// (async only)に対応するため adapter.load は Promise を返す。
// 既定 adapter は createDefaultAdapter が `__TAURI_INTERNALS__` を
// runtime 検出し Tauri/Web を切替。テストは fakeAdapter を引数注入。
export function useSlateState(
  adapter: PersistenceAdapter = createDefaultAdapter(),
) {
  const [layers, setLayers] = useState<Layer[]>(() => [freshLayer('main')])
  const [activeIdx, setActiveIdx] = useState(0)
  const [cursor, setCursor] = useState({ col: 4, row: 4 })
  const [mode, setMode] = useState<AppState['mode']>('NORMAL')
  const [editBuffer, setEditBuffer] = useState('')

  const [cmdValue, setCmdValue] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchMatches, setSearchMatches] = useState<string[]>([])
  const [searchIdx, setSearchIdx] = useState(-1)

  const [undoStack, setUndoStack] = useState<Layer[][]>([])
  const [redoStack, setRedoStack] = useState<Layer[][]>([])
  const [clipboard, setClipboard] = useState<{ text: string } | null>(null)

  const [pendingBuf, setPendingBuf] = useState('')

  const [showHelp, setShowHelp] = useState(false)
  const [showExport, setShowExport] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [message, setMessage] = useState('press ? for help')

  // 復元完了まで auto-save を抑止する。さもないと初期描画の既定値が
  // load より先に書き戻され、まだ読めていない永続データを上書きする。
  const restoredRef = useRef(false)

  const stateRef = useRef<AppState>(null as unknown as AppState)
  stateRef.current = {
    layers,
    activeIdx,
    cursor,
    mode,
    editBuffer,
    cmdValue,
    searchQuery,
    searchMatches,
    searchIdx,
    undoStack,
    redoStack,
    clipboard,
    pendingBuf,
    showHelp,
    showExport,
    zoom,
    message,
  }

  const isComposingRef = useRef(false)

  const pushHistory = useCallback((nextLayers: Layer[]) => {
    setUndoStack((u) => pushHist(u, stateRef.current.layers).undo)
    setRedoStack([])
    setLayers(nextLayers)
  }, [])

  const updateActiveLayer = useCallback(
    (mut: (L: Layer) => void) => {
      const cur = stateRef.current
      const next = cloneLayers(cur.layers)
      mut(next[cur.activeIdx])
      pushHistory(next)
    },
    [pushHistory],
  )

  const flashMsg = useCallback((m: string) => {
    setMessage(m)
    setTimeout(() => {
      setMessage((cur) => (cur === m ? '' : cur))
    }, 1800)
  }, [])

  const moveCursor = useCallback((dir: Dir, count = 1) => {
    setCursor((c) => {
      let { col, row } = c
      const d = DIR[dir]
      for (let i = 0; i < count; i++) {
        const nc = col + d.dc
        const nr = row + d.dr
        if (!inBounds(nc, nr)) break
        col = nc
        row = nr
      }
      return { col, row }
    })
  }, [])

  const jumpCoord = useCallback(
    (suji: number, dan: number) => {
      const col = sujiToCol(suji)
      const row = danToRow(dan)
      if (inBounds(col, row)) {
        setCursor({ col, row })
        flashMsg(`→ ${suji}${KANJI_DIGITS[row]}`)
      }
    },
    [flashMsg],
  )

  const enterInsert = useCallback(() => {
    const cur = stateRef.current
    const k = cellKey(cur.cursor.col, cur.cursor.row)
    const existing = cur.layers[cur.activeIdx].cells[k]
    setEditBuffer(existing ? existing.text : '')
    setMode('INSERT')
  }, [])

  const exitInsert = useCallback(
    (commit: boolean) => {
      if (commit) {
        const cur = stateRef.current
        const k = cellKey(cur.cursor.col, cur.cursor.row)
        const text = cur.editBuffer
        updateActiveLayer((L) => {
          if (text.trim() === '') {
            delete L.cells[k]
          } else {
            L.cells[k] = { text }
          }
        })
      }
      setMode('NORMAL')
      setEditBuffer('')
    },
    [updateActiveLayer],
  )

  const deleteSticky = useCallback(() => {
    updateActiveLayer((L) => {
      const k = cellKey(
        stateRef.current.cursor.col,
        stateRef.current.cursor.row,
      )
      delete L.cells[k]
    })
    flashMsg('sticky deleted')
  }, [updateActiveLayer, flashMsg])

  const deleteCell = useCallback(() => {
    updateActiveLayer((L) => {
      const { col, row } = stateRef.current.cursor
      const k = cellKey(col, row)
      delete L.cells[k]
      L.arrows = L.arrows.filter(
        (a) => !(a.fromCol === col && a.fromRow === row),
      )
    })
    flashMsg('cell cleared')
  }, [updateActiveLayer, flashMsg])

  const yank = useCallback(() => {
    const cur = stateRef.current
    const k = cellKey(cur.cursor.col, cur.cursor.row)
    const s = cur.layers[cur.activeIdx].cells[k]
    if (s) {
      setClipboard({ text: s.text })
      flashMsg(`yanked: ${s.text.split('\n')[0].slice(0, 24)}`)
    } else {
      flashMsg('nothing to yank')
    }
  }, [flashMsg])

  const paste = useCallback(() => {
    const cur = stateRef.current
    if (!cur.clipboard) {
      flashMsg('clipboard empty')
      return
    }
    updateActiveLayer((L) => {
      const k = cellKey(cur.cursor.col, cur.cursor.row)
      L.cells[k] = { text: cur.clipboard!.text }
    })
    flashMsg('pasted')
  }, [updateActiveLayer, flashMsg])

  const toggleArrow = useCallback(
    (dir: Dir) => {
      const cur = stateRef.current
      const { col, row } = cur.cursor
      const d = DIR[dir]
      if (!inBounds(col + d.dc, row + d.dr)) {
        flashMsg('out of bounds')
        return
      }
      updateActiveLayer((L) => {
        const i = L.arrows.findIndex(
          (a) => a.fromCol === col && a.fromRow === row && a.dir === dir,
        )
        if (i >= 0) {
          L.arrows.splice(i, 1)
        } else {
          L.arrows.push({ fromCol: col, fromRow: row, dir })
        }
      })
    },
    [updateActiveLayer, flashMsg],
  )

  const doUndo = useCallback(() => {
    const cur = stateRef.current
    const r = popUndo(cur.undoStack, cur.redoStack, cur.layers)
    if (!r) {
      flashMsg('already at oldest')
      return
    }
    setUndoStack(r.undo)
    setRedoStack(r.redo)
    setLayers(r.layers)
  }, [flashMsg])

  const doRedo = useCallback(() => {
    const cur = stateRef.current
    const r = popRedo(cur.undoStack, cur.redoStack, cur.layers)
    if (!r) {
      flashMsg('already at newest')
      return
    }
    setUndoStack(r.undo)
    setRedoStack(r.redo)
    setLayers(r.layers)
  }, [flashMsg])

  const cycleLayer = useCallback((delta: number) => {
    setActiveIdx((i) => {
      const n = stateRef.current.layers.length
      return (((i + delta) % n) + n) % n
    })
  }, [])

  const runCommand = useCallback(
    (raw: string) => {
      const s = raw.trim()
      if (!s) return
      const jumpM = s.match(/^(\d)(\d)$/)
      if (jumpM) {
        jumpCoord(parseInt(jumpM[1], 10), parseInt(jumpM[2], 10))
        return
      }
      const parts = s.split(/\s+/)
      const head = parts[0]

      if (head === 'export' || head === 'mermaid' || head === 'e') {
        setShowExport(true)
        return
      }
      if (head === 'help' || head === 'h') {
        setShowHelp(true)
        return
      }
      if (head === 'clear') {
        updateActiveLayer((L) => {
          L.cells = {}
          L.arrows = []
        })
        flashMsg('layer cleared')
        return
      }
      if (head === 'q' || head === 'w' || head === 'wq') {
        flashMsg('changes are kept automatically')
        return
      }
      if (head === 'layer') {
        const sub = parts[1]
        const arg = parts.slice(2).join(' ')
        if (sub === 'add' || sub === 'new') {
          const name = arg || `layer-${stateRef.current.layers.length + 1}`
          const next = cloneLayers(stateRef.current.layers)
          next.push(freshLayer(name))
          pushHistory(next)
          setActiveIdx(next.length - 1)
          flashMsg(`+ ${name}`)
          return
        }
        if (sub === 'rename' || sub === 'mv') {
          if (!arg) {
            flashMsg('usage: :layer rename <name>')
            return
          }
          updateActiveLayer((L) => {
            L.name = arg
          })
          flashMsg(`renamed → ${arg}`)
          return
        }
        if (sub === 'del' || sub === 'rm' || sub === 'delete') {
          const cur = stateRef.current
          if (cur.layers.length <= 1) {
            flashMsg('cannot delete last layer')
            return
          }
          const next = cloneLayers(cur.layers)
          next.splice(cur.activeIdx, 1)
          pushHistory(next)
          setActiveIdx(Math.max(0, cur.activeIdx - 1))
          flashMsg('layer deleted')
          return
        }
        flashMsg('usage: :layer add|rename|del')
        return
      }
      flashMsg(`E: unknown command '${head}'`)
    },
    [jumpCoord, updateActiveLayer, pushHistory, flashMsg],
  )

  const runSearch = useCallback(
    (q: string) => {
      setSearchQuery(q)
      if (!q) {
        setSearchMatches([])
        setSearchIdx(-1)
        return
      }
      const cur = stateRef.current
      const layer = cur.layers[cur.activeIdx]
      const hits: string[] = []
      const ql = q.toLowerCase()
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const k = cellKey(c, r)
          const s = layer.cells[k]
          if (s && s.text.toLowerCase().includes(ql)) hits.push(k)
        }
      }
      setSearchMatches(hits)
      if (hits.length === 0) {
        flashMsg(`no match: ${q}`)
        setSearchIdx(-1)
      } else {
        setSearchIdx(0)
        const { col, row } = parseKey(hits[0])
        setCursor({ col, row })
        flashMsg(`${hits.length} match${hits.length > 1 ? 'es' : ''}`)
      }
    },
    [flashMsg],
  )

  const searchStep = useCallback(
    (delta: number) => {
      const cur = stateRef.current
      if (cur.searchMatches.length === 0) return
      const n = cur.searchMatches.length
      const ni = (((cur.searchIdx + delta) % n) + n) % n
      setSearchIdx(ni)
      const { col, row } = parseKey(cur.searchMatches[ni])
      setCursor({ col, row })
      flashMsg(`match ${ni + 1}/${n}`)
    },
    [flashMsg],
  )

  const dispatch = useCallback(
    (cmd: Command) => {
      switch (cmd.type) {
        case 'MOVE':
          moveCursor(cmd.dir, cmd.count)
          break
        case 'JUMP':
          jumpCoord(cmd.suji, cmd.dan)
          break
        case 'JUMP_HOME':
          setCursor({ col: 0, row: 0 })
          break
        case 'JUMP_END':
          setCursor({ col: 8, row: 8 })
          break
        case 'INSERT':
          enterInsert()
          break
        case 'X':
          deleteSticky()
          break
        case 'DD':
          deleteCell()
          break
        case 'YY':
          yank()
          break
        case 'P':
          paste()
          break
        case 'ARROW':
          toggleArrow(cmd.dir)
          break
        case 'UNDO':
          doUndo()
          break
        case 'HELP':
          setShowHelp(true)
          break
        case 'CMD_MODE':
          setCmdValue('')
          setMode('COMMAND')
          break
        case 'SEARCH_MODE':
          setCmdValue('')
          setMode('SEARCH')
          break
        case 'SEARCH_NEXT':
          searchStep(cmd.dir)
          break
        default:
          break
      }
    },
    [
      moveCursor,
      jumpCoord,
      enterInsert,
      deleteSticky,
      deleteCell,
      yank,
      paste,
      toggleArrow,
      doUndo,
      searchStep,
    ],
  )

  useEffect(() => {
    function onCompStart() {
      isComposingRef.current = true
    }
    function onCompEnd() {
      isComposingRef.current = false
    }
    window.addEventListener('compositionstart', onCompStart)
    window.addEventListener('compositionend', onCompEnd)
    return () => {
      window.removeEventListener('compositionstart', onCompStart)
      window.removeEventListener('compositionend', onCompEnd)
    }
  }, [])

  useEffect(() => {
    const onKey = createKeyHandler({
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
    })
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [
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
  ])

  useEffect(() => {
    let cancelled = false
    void adapter.load().then((restored) => {
      if (cancelled || !restored) {
        restoredRef.current = true
        return
      }
      setLayers(restored.layers)
      setActiveIdx(restored.activeIdx)
      setZoom(restored.zoom)
      restoredRef.current = true
    })
    return () => {
      cancelled = true
    }
  }, [adapter])

  // 全 mutation 後 debounce ~300ms で自動保存(03 §11 / docs/04 §9)。
  // 永続対象は layers/activeIdx/zoom のみ。debounce タイマを render 跨ぎで
  // 維持するため ref で保持。effect cleanup で flush すると mutation 毎に
  // 即時保存されデバウンスが無効化されるため、flush は unmount 時のみ。
  const saveRef = useRef(debounce(adapter.save.bind(adapter), 300))
  useEffect(() => {
    if (!restoredRef.current) return
    saveRef.current({ layers, activeIdx, zoom })
  }, [layers, activeIdx, zoom])
  useEffect(() => {
    const save = saveRef.current
    return () => save.flush()
  }, [])

  const submitCmd = useCallback(() => {
    const cur = stateRef.current
    if (cur.mode === 'COMMAND') runCommand(cur.cmdValue)
    if (cur.mode === 'SEARCH') runSearch(cur.cmdValue)
    setMode('NORMAL')
    setCmdValue('')
  }, [runCommand, runSearch])

  const cancelCmd = useCallback(() => {
    setMode('NORMAL')
    setCmdValue('')
  }, [])

  // dev/screenshot hook(03 §12)。production では import.meta.env.DEV が
  // false に静的置換され、本体は dead code として tree-shake で除去される。
  // 名前と引数は app.jsx L351-381 の逐語仕様(README L523-537)。
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const w = window as unknown as Record<string, unknown>
    w.__demoLoad = (cells: Record<string, { text: string }>, arrows: Layer['arrows']) => {
      const cur = stateRef.current
      const next = cloneLayers(cur.layers)
      next[cur.activeIdx].cells = cells || {}
      next[cur.activeIdx].arrows = arrows || []
      setLayers(next)
    }
    w.__setCursor = (col: number, row: number) => setCursor({ col, row })
    w.__setMode = (m: AppState['mode']) => setMode(m)
    w.__setEditBuffer = (t: string) => setEditBuffer(t)
    w.__setZoom = (z: number) => setZoom(z)
    w.__setShowHelp = (v: unknown) => setShowHelp(!!v)
    w.__setShowExport = (v: unknown) => setShowExport(!!v)
    w.__resetAll = () => {
      setLayers([freshLayer('main')])
      setActiveIdx(0)
      setCursor({ col: 4, row: 4 })
      setMode('NORMAL')
      setEditBuffer('')
      setZoom(1)
      setShowHelp(false)
      setShowExport(false)
      setPendingBuf('')
      setCmdValue('')
      setSearchMatches([])
      setSearchIdx(-1)
      setSearchQuery('')
      setUndoStack([])
      setRedoStack([])
      setMessage('')
    }
    return () => {
      delete w.__demoLoad
      delete w.__setCursor
      delete w.__setMode
      delete w.__setEditBuffer
      delete w.__setZoom
      delete w.__setShowHelp
      delete w.__setShowExport
      delete w.__resetAll
    }
  }, [])

  return {
    layers,
    activeIdx,
    cursor,
    mode,
    editBuffer,
    cmdValue,
    searchMatches,
    searchIdx,
    pendingBuf,
    showHelp,
    showExport,
    zoom,
    message,
    setActiveIdx,
    setEditBuffer,
    setCmdValue,
    setShowHelp,
    setShowExport,
    exitInsert,
    submitCmd,
    cancelCmd,
    searchQuery,
    clipboard,
    undoStack,
    redoStack,
  }
}
