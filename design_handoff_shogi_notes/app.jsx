// app.jsx — main App + state + global key dispatch
/* global React, ReactDOM, window */
const { useState, useEffect, useRef, useCallback } = React;

const {
  cloneLayers, exportMermaid, matchBuffer,
  cellKey, parseKey, inBounds, DIR,
  sujiToCol, danToRow, coordStr,
  TitleBar, LayersPanel, CheatSheet, Minimap, StatusBar,
  Board, CmdBar, HelpOverlay, ExportOverlay, FocusEditor,
} = window;

const MAX_HISTORY = 60;
const BASE_CELL_PX = 70;
const ZOOM_MIN = 0.6;
const ZOOM_MAX = 1.6;
const ZOOM_STEP = 0.15;

function freshLayer(name = 'main') {
  return {
    id: 'L' + Math.random().toString(36).slice(2, 7),
    name,
    cells:  {},
    arrows: [],
  };
}

function App() {
  // ── core state ──────────────────────────────────────────────
  const [layers, setLayers] = useState(() => [freshLayer('main')]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [cursor, setCursor] = useState({ col: 4, row: 4 });   // 5五
  const [mode, setMode] = useState('NORMAL');
  const [editBuffer, setEditBuffer] = useState('');

  // command line / search
  const [cmdValue, setCmdValue] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatches, setSearchMatches] = useState([]);
  const [searchIdx, setSearchIdx] = useState(-1);

  // history
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [clipboard, setClipboard] = useState(null);

  // key buffer (NORMAL mode pending input)
  const [pendingBuf, setPendingBuf] = useState('');

  // overlays / chrome
  const [showHelp, setShowHelp] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [message, setMessage] = useState('press ? for help');

  // ─── stateRef so the global keydown handler always sees fresh state ───
  const stateRef = useRef();
  stateRef.current = {
    layers, activeIdx, cursor, mode, editBuffer,
    cmdValue, searchQuery, searchMatches, searchIdx,
    undoStack, redoStack, clipboard,
    pendingBuf, showHelp, showExport, zoom,
  };

  // ── mutation primitives ────────────────────────────────────
  const pushHistory = useCallback((nextLayers) => {
    setUndoStack((u) => {
      const snap = cloneLayers(stateRef.current.layers);
      const next = [...u, snap];
      if (next.length > MAX_HISTORY) next.shift();
      return next;
    });
    setRedoStack([]);
    setLayers(nextLayers);
  }, []);

  const updateActiveLayer = useCallback((mut) => {
    const cur = stateRef.current;
    const next = cloneLayers(cur.layers);
    mut(next[cur.activeIdx]);
    pushHistory(next);
  }, [pushHistory]);

  const flashMsg = useCallback((m) => {
    setMessage(m);
    setTimeout(() => {
      // only clear if no newer message overwrote us
      setMessage((cur) => (cur === m ? '' : cur));
    }, 1800);
  }, []);

  // ── cursor moves ───────────────────────────────────────────
  const moveCursor = useCallback((dir, count = 1) => {
    setCursor((c) => {
      let { col, row } = c;
      const d = DIR[dir];
      for (let i = 0; i < count; i++) {
        const nc = col + d.dc, nr = row + d.dr;
        if (!inBounds(nc, nr)) break;
        col = nc; row = nr;
      }
      return { col, row };
    });
  }, []);

  const jumpCoord = useCallback((suji, dan) => {
    const col = sujiToCol(suji), row = danToRow(dan);
    if (inBounds(col, row)) {
      setCursor({ col, row });
      flashMsg(`→ ${suji}${window.KANJI_DIGITS[row]}`);
    }
  }, [flashMsg]);

  // ── INSERT mode ───────────────────────────────────────────
  const enterInsert = useCallback(() => {
    const cur = stateRef.current;
    const k = cellKey(cur.cursor.col, cur.cursor.row);
    const existing = cur.layers[cur.activeIdx].cells[k];
    setEditBuffer(existing ? existing.text : '');
    setMode('INSERT');
  }, []);

  const exitInsert = useCallback((commit) => {
    if (commit) {
      const cur = stateRef.current;
      const k = cellKey(cur.cursor.col, cur.cursor.row);
      const text = cur.editBuffer;
      updateActiveLayer((L) => {
        if (text.trim() === '') {
          delete L.cells[k];
        } else {
          L.cells[k] = { text };
        }
      });
    }
    setMode('NORMAL');
    setEditBuffer('');
  }, [updateActiveLayer]);

  // ── Delete / yank / paste ─────────────────────────────────
  const deleteSticky = useCallback(() => {
    updateActiveLayer((L) => {
      const k = cellKey(stateRef.current.cursor.col, stateRef.current.cursor.row);
      delete L.cells[k];
    });
    flashMsg('sticky deleted');
  }, [updateActiveLayer, flashMsg]);

  const deleteCell = useCallback(() => {
    updateActiveLayer((L) => {
      const { col, row } = stateRef.current.cursor;
      const k = cellKey(col, row);
      delete L.cells[k];
      L.arrows = L.arrows.filter((a) => !(a.fromCol === col && a.fromRow === row));
    });
    flashMsg('cell cleared');
  }, [updateActiveLayer, flashMsg]);

  const yank = useCallback(() => {
    const cur = stateRef.current;
    const k = cellKey(cur.cursor.col, cur.cursor.row);
    const s = cur.layers[cur.activeIdx].cells[k];
    if (s) {
      setClipboard({ text: s.text });
      flashMsg(`yanked: ${s.text.split('\n')[0].slice(0, 24)}`);
    } else {
      flashMsg('nothing to yank');
    }
  }, [flashMsg]);

  const paste = useCallback(() => {
    const cur = stateRef.current;
    if (!cur.clipboard) { flashMsg('clipboard empty'); return; }
    updateActiveLayer((L) => {
      const k = cellKey(cur.cursor.col, cur.cursor.row);
      L.cells[k] = { text: cur.clipboard.text };
    });
    flashMsg('pasted');
  }, [updateActiveLayer, flashMsg]);

  // ── Arrows ────────────────────────────────────────────────
  const toggleArrow = useCallback((dir) => {
    const cur = stateRef.current;
    const { col, row } = cur.cursor;
    const d = DIR[dir];
    if (!inBounds(col + d.dc, row + d.dr)) {
      flashMsg('out of bounds');
      return;
    }
    updateActiveLayer((L) => {
      const i = L.arrows.findIndex(
        (a) => a.fromCol === col && a.fromRow === row && a.dir === dir
      );
      if (i >= 0) {
        L.arrows.splice(i, 1);
      } else {
        L.arrows.push({ fromCol: col, fromRow: row, dir });
      }
    });
  }, [updateActiveLayer, flashMsg]);

  // ── Undo / redo ───────────────────────────────────────────
  const doUndo = useCallback(() => {
    setUndoStack((u) => {
      if (u.length === 0) { flashMsg('already at oldest'); return u; }
      const prev = u[u.length - 1];
      setRedoStack((r) => [...r, cloneLayers(stateRef.current.layers)]);
      setLayers(prev);
      return u.slice(0, -1);
    });
  }, [flashMsg]);

  const doRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) { flashMsg('already at newest'); return r; }
      const next = r[r.length - 1];
      setUndoStack((u) => [...u, cloneLayers(stateRef.current.layers)]);
      setLayers(next);
      return r.slice(0, -1);
    });
  }, [flashMsg]);

  // ── Layer ops ─────────────────────────────────────────────
  const cycleLayer = useCallback((delta) => {
    setActiveIdx((i) => {
      const n = stateRef.current.layers.length;
      return ((i + delta) % n + n) % n;
    });
  }, []);

  // ── Command line ──────────────────────────────────────────
  const runCommand = useCallback((raw) => {
    const s = raw.trim();
    if (!s) return;
    // direct coord jump:  :55  / :77
    const jumpM = s.match(/^(\d)(\d)$/);
    if (jumpM) {
      jumpCoord(parseInt(jumpM[1], 10), parseInt(jumpM[2], 10));
      return;
    }
    const parts = s.split(/\s+/);
    const head = parts[0];
    const rest = s.slice(head.length).trim();

    if (head === 'export' || head === 'mermaid' || head === 'e') {
      setShowExport(true); return;
    }
    if (head === 'help' || head === 'h') { setShowHelp(true); return; }
    if (head === 'clear') {
      updateActiveLayer((L) => { L.cells = {}; L.arrows = []; });
      flashMsg('layer cleared'); return;
    }
    if (head === 'q' || head === 'w' || head === 'wq') {
      flashMsg('changes are kept automatically'); return;
    }
    if (head === 'layer') {
      const sub = parts[1];
      const arg = parts.slice(2).join(' ');
      if (sub === 'add' || sub === 'new') {
        const name = arg || `layer-${stateRef.current.layers.length + 1}`;
        const next = cloneLayers(stateRef.current.layers);
        next.push(freshLayer(name));
        pushHistory(next);
        setActiveIdx(next.length - 1);
        flashMsg(`+ ${name}`);
        return;
      }
      if (sub === 'rename' || sub === 'mv') {
        if (!arg) { flashMsg('usage: :layer rename <name>'); return; }
        updateActiveLayer((L) => { L.name = arg; });
        flashMsg(`renamed → ${arg}`);
        return;
      }
      if (sub === 'del' || sub === 'rm' || sub === 'delete') {
        const cur = stateRef.current;
        if (cur.layers.length <= 1) { flashMsg('cannot delete last layer'); return; }
        const next = cloneLayers(cur.layers);
        next.splice(cur.activeIdx, 1);
        pushHistory(next);
        setActiveIdx(Math.max(0, cur.activeIdx - 1));
        flashMsg('layer deleted');
        return;
      }
      flashMsg('usage: :layer add|rename|del');
      return;
    }
    flashMsg(`E: unknown command '${head}'`);
  }, [jumpCoord, updateActiveLayer, pushHistory, flashMsg]);

  // ── Search ────────────────────────────────────────────────
  const runSearch = useCallback((q) => {
    setSearchQuery(q);
    if (!q) { setSearchMatches([]); setSearchIdx(-1); return; }
    const cur = stateRef.current;
    const layer = cur.layers[cur.activeIdx];
    const hits = [];
    const ql = q.toLowerCase();
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const k = cellKey(c, r);
        const s = layer.cells[k];
        if (s && s.text.toLowerCase().includes(ql)) hits.push(k);
      }
    }
    setSearchMatches(hits);
    if (hits.length === 0) {
      flashMsg(`no match: ${q}`);
      setSearchIdx(-1);
    } else {
      setSearchIdx(0);
      const { col, row } = parseKey(hits[0]);
      setCursor({ col, row });
      flashMsg(`${hits.length} match${hits.length > 1 ? 'es' : ''}`);
    }
  }, [flashMsg]);

  const searchStep = useCallback((delta) => {
    const cur = stateRef.current;
    if (cur.searchMatches.length === 0) return;
    const n = cur.searchMatches.length;
    const ni = ((cur.searchIdx + delta) % n + n) % n;
    setSearchIdx(ni);
    const { col, row } = parseKey(cur.searchMatches[ni]);
    setCursor({ col, row });
    flashMsg(`match ${ni + 1}/${n}`);
  }, [flashMsg]);

  // ── Dispatch a matched normal-mode command ───────────────
  const dispatch = useCallback((cmd) => {
    switch (cmd.type) {
      case 'MOVE':       moveCursor(cmd.dir, cmd.count); break;
      case 'JUMP':       jumpCoord(cmd.suji, cmd.dan); break;
      case 'JUMP_HOME':  setCursor({ col: 0, row: 0 }); break;
      case 'JUMP_END':   setCursor({ col: 8, row: 8 }); break;
      case 'INSERT':     enterInsert(); break;
      case 'X':          deleteSticky(); break;
      case 'DD':         deleteCell(); break;
      case 'YY':         yank(); break;
      case 'P':          paste(); break;
      case 'ARROW':      toggleArrow(cmd.dir); break;
      case 'UNDO':       doUndo(); break;
      case 'HELP':       setShowHelp(true); break;
      case 'CMD_MODE':   setCmdValue(''); setMode('COMMAND'); break;
      case 'SEARCH_MODE':setCmdValue(''); setMode('SEARCH'); break;
      case 'SEARCH_NEXT':searchStep(cmd.dir); break;
      default: break;
    }
  }, [moveCursor, jumpCoord, enterInsert, deleteSticky, deleteCell,
      yank, paste, toggleArrow, doUndo, searchStep]);

  // ── Dev/screenshot hook: load demo data directly ─────────
  useEffect(() => {
    window.__demoLoad = (cells, arrows) => {
      const cur = stateRef.current;
      const next = cloneLayers(cur.layers);
      next[cur.activeIdx].cells  = cells  || {};
      next[cur.activeIdx].arrows = arrows || [];
      setLayers(next);
    };
    window.__setCursor    = (col, row) => setCursor({ col, row });
    window.__setMode      = (m) => setMode(m);
    window.__setEditBuffer= (t) => setEditBuffer(t);
    window.__setZoom      = (z) => setZoom(z);
    window.__setShowHelp  = (v) => setShowHelp(!!v);
    window.__setShowExport= (v) => setShowExport(!!v);
    window.__resetAll     = () => {
      setLayers([freshLayer('main')]);
      setActiveIdx(0);
      setCursor({ col: 4, row: 4 });
      setMode('NORMAL');
      setEditBuffer('');
      setZoom(1);
      setShowHelp(false);
      setShowExport(false);
      setPendingBuf('');
      setCmdValue('');
      setSearchMatches([]); setSearchIdx(-1); setSearchQuery('');
      setUndoStack([]); setRedoStack([]);
      setMessage('');
    };
  }, []);

  // ── Global keydown ────────────────────────────────────────
  useEffect(() => {
    function onKey(e) {
      const cur = stateRef.current;

      // Always allow Esc to close overlays first
      if (e.key === 'Escape') {
        if (cur.showHelp)   { e.preventDefault(); setShowHelp(false);   return; }
        if (cur.showExport) { e.preventDefault(); setShowExport(false); return; }
      }
      if (cur.showHelp || cur.showExport) return;   // overlays own input

      // INSERT — the textarea handles input; only respond to Esc here
      if (cur.mode === 'INSERT') {
        // Escape handled by textarea onKeyDown for proper commit
        return;
      }

      // COMMAND / SEARCH — the input handles its own input; only Esc back-up
      if (cur.mode === 'COMMAND' || cur.mode === 'SEARCH') {
        if (e.key === 'Escape') {
          e.preventDefault();
          setMode('NORMAL'); setCmdValue('');
        }
        return;
      }

      // ─── NORMAL mode ────────────────────────────────────────
      // System-level shortcuts first
      if ((e.metaKey || e.ctrlKey) && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault(); doRedo(); return;
      }
      if (e.ctrlKey && e.key === 'c') {
        // clear pending
        setPendingBuf(''); return;
      }
      // Tab → next layer  /  Shift-Tab → prev
      if (e.key === 'Tab') {
        e.preventDefault();
        cycleLayer(e.shiftKey ? -1 : 1);
        return;
      }
      // Zoom shortcuts (bypass the buffer matcher)
      if (e.key === '+' || (e.key === '=' && e.shiftKey)) {
        e.preventDefault();
        setZoom((z) => {
          const nz = Math.min(ZOOM_MAX, +(z + ZOOM_STEP).toFixed(2));
          flashMsg(`zoom ${Math.round(nz * 100)}%`);
          return nz;
        });
        return;
      }
      if (e.key === '-') {
        e.preventDefault();
        setZoom((z) => {
          const nz = Math.max(ZOOM_MIN, +(z - ZOOM_STEP).toFixed(2));
          flashMsg(`zoom ${Math.round(nz * 100)}%`);
          return nz;
        });
        return;
      }
      if (e.key === '=') {
        e.preventDefault();
        setZoom(1); flashMsg('zoom 100%');
        return;
      }
      // Arrow keys → hjkl equivalents (for users not yet in muscle memory)
      const arrowMap = { ArrowLeft: 'h', ArrowDown: 'j', ArrowUp: 'k', ArrowRight: 'l' };
      if (arrowMap[e.key]) {
        e.preventDefault();
        moveCursor(arrowMap[e.key], 1);
        setPendingBuf('');
        return;
      }
      // Enter on a cell → behaves like 'i'
      if (e.key === 'Enter') {
        e.preventDefault();
        enterInsert();
        return;
      }

      // Modifier-key alone? ignore
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // Build candidate buffer
      const k = e.key;
      // ignore non-printable
      if (k.length !== 1) return;
      e.preventDefault();

      const nextBuf = cur.pendingBuf + k;
      const res = matchBuffer(nextBuf);

      if (res.kind === 'done') {
        setPendingBuf('');
        dispatch(res.cmd);
      } else if (res.kind === 'pending') {
        setPendingBuf(nextBuf);
      } else {
        // reject — try the current key as a fresh buffer
        setPendingBuf('');
        const fresh = matchBuffer(k);
        if (fresh.kind === 'done') dispatch(fresh.cmd);
        else if (fresh.kind === 'pending') setPendingBuf(k);
        // else: silently drop
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cycleLayer, dispatch, doRedo, enterInsert, moveCursor]);

  // ── Submit handlers for the cmd / search bar ──────────────
  const submitCmd = useCallback(() => {
    const cur = stateRef.current;
    if (cur.mode === 'COMMAND') runCommand(cur.cmdValue);
    if (cur.mode === 'SEARCH')  runSearch(cur.cmdValue);
    setMode('NORMAL'); setCmdValue('');
  }, [runCommand, runSearch]);
  const cancelCmd = useCallback(() => {
    setMode('NORMAL'); setCmdValue('');
  }, []);

  // ── Open export from anywhere ─────────────────────────────
  // (nothing extra here — :export already opens overlay)

  // ── Render ────────────────────────────────────────────────
  const activeLayer = layers[activeIdx];
  const cursorCoord = coordStr(cursor.col, cursor.row);

  // count to display in status bar (leading digits of pending buffer)
  const countDisplay = (pendingBuf.match(/^\d+/) || [''])[0];

  return (
    <div className="win">
      <TitleBar mode={mode} layerName={activeLayer.name} cursorCoord={cursorCoord} />
      <div className="body">
        <LayersPanel
          layers={layers}
          activeIdx={activeIdx}
          onPick={(i) => setActiveIdx(i)}
        />
        <div className="center">
          <div className="center-pad">
            <Board
              layer={activeLayer}
              cursor={cursor}
              mode={mode}
              cellSize={Math.round(BASE_CELL_PX * zoom)}
              searchMatches={searchMatches}
              searchIdx={searchIdx}
            />
            {mode === 'INSERT' && (
              <FocusEditor
                coord={cursorCoord}
                value={editBuffer}
                onChange={setEditBuffer}
                onExit={exitInsert}
              />
            )}
          </div>
          <CmdBar
            mode={mode}
            value={cmdValue}
            onChange={setCmdValue}
            onSubmit={submitCmd}
            onCancel={cancelCmd}
            hint={
              mode === 'NORMAL'
                ? `${pendingBuf ? `… ${pendingBuf}` : ''}`
                : ''
            }
          />
        </div>
        <div className="panel right">
          <Minimap layer={activeLayer} cursor={cursor} />
          <CheatSheet />
        </div>
        <StatusBar
          mode={mode}
          cursor={cursor}
          layerName={activeLayer.name}
          pending={pendingBuf}
          count={countDisplay && countDisplay.length >= 1 ? countDisplay : ''}
          message={message}
          zoom={zoom}
        />
      </div>

      {showHelp   && <HelpOverlay   onClose={() => setShowHelp(false)} />}
      {showExport && <ExportOverlay layer={activeLayer} onClose={() => setShowExport(false)} />}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
