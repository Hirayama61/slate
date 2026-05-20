// components.jsx — presentational pieces
/* global window, React */
const { useRef, useEffect, useMemo } = React;

// ── Title bar ──────────────────────────────────────────────────
function TitleBar({ mode, layerName, cursorCoord }) {
  return (
    <div className="titlebar">
      <div className="tl-lights">
        <div className="tl-dot tl-r" />
        <div className="tl-dot tl-y" />
        <div className="tl-dot tl-g" />
      </div>
      <div className="tt">
        <span className="b">shogi-notes</span>
        <span className="sep">·</span>
        <span>{layerName}</span>
        <span className="sep">·</span>
        <span className="mod">{cursorCoord}</span>
      </div>
    </div>
  );
}

// ── Layers panel ───────────────────────────────────────────────
function LayersPanel({ layers, activeIdx, onPick }) {
  return (
    <div className="panel left">
      <div className="panel-h"><span className="dot" /> Layers</div>
      <div className="layers">
        {layers.map((L, i) => {
          const count = Object.keys(L.cells || {}).length;
          const arrows = (L.arrows || []).length;
          return (
            <div
              key={L.id}
              className={`layer ${i === activeIdx ? 'active' : ''}`}
              onClick={() => onPick(i)}
            >
              <span className="idx">{i + 1}</span>
              <span className="nm">{L.name}</span>
              <span className="count">{count}·{arrows}</span>
            </div>
          );
        })}
      </div>
      <div className="layers-foot">
        <div><kbd>Tab</kbd> / <kbd>⇧Tab</kbd> cycle</div>
        <div><kbd>:layer add</kbd> name</div>
        <div><kbd>:layer del</kbd></div>
        <div><kbd>:layer rename</kbd> name</div>
      </div>
    </div>
  );
}

// ── Cheat sheet (right panel, lower) ──────────────────────────
function CheatSheet() {
  return (
    <div className="cheats">
      <div className="grp">
        <div className="grp-h">Move</div>
        <div className="row"><span className="k">h j k l</span><span className="d">← ↓ ↑ →</span></div>
        <div className="row"><span className="k">3j</span><span className="d">repeat</span></div>
        <div className="row"><span className="k">5五 (55)</span><span className="d">jump</span></div>
        <div className="row"><span className="k">gg / G</span><span className="d">home / end</span></div>
      </div>
      <div className="grp">
        <div className="grp-h">Edit</div>
        <div className="row"><span className="k">i</span><span className="d">sticky</span></div>
        <div className="row"><span className="k">z + hjkl</span><span className="d">arrow</span></div>
        <div className="row"><span className="k">x · dd</span><span className="d">delete</span></div>
        <div className="row"><span className="k">yy · p</span><span className="d">yank/paste</span></div>
        <div className="row"><span className="k">u · ⌃r</span><span className="d">undo/redo</span></div>
      </div>
      <div className="grp">
        <div className="grp-h">Find</div>
        <div className="row"><span className="k">/text</span><span className="d">search</span></div>
        <div className="row"><span className="k">n · N</span><span className="d">next / prev</span></div>
      </div>
      <div className="grp">
        <div className="grp-h">Cmd</div>
        <div className="row"><span className="k">+ / -</span><span className="d">zoom in/out</span></div>
        <div className="row"><span className="k">=</span><span className="d">zoom 100%</span></div>
        <div className="row"><span className="k">:export</span><span className="d">mermaid</span></div>
        <div className="row"><span className="k">:layer …</span><span className="d">manage</span></div>
        <div className="row"><span className="k">?</span><span className="d">full help</span></div>
      </div>
    </div>
  );
}

// ── Minimap ────────────────────────────────────────────────────
function Minimap({ layer, cursor }) {
  const cells = layer.cells || {};
  const arrows = layer.arrows || [];

  // Build 9x9 cell grid
  const items = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const k = `${c},${r}`;
      const has = !!cells[k];
      const cur = cursor.col === c && cursor.row === r;
      items.push(
        <div
          key={k}
          className={`mm-cell ${has ? 'has' : ''} ${cur ? 'cur' : ''}`}
        />
      );
    }
  }

  return (
    <div className="minimap">
      <div className="panel-h" style={{ padding: '0 0 8px', borderBottom: 'none' }}>
        <span className="dot" /> Minimap
      </div>
      <div className="mm-grid">
        {items}
        <svg className="mm-svg" viewBox="0 0 9 9" preserveAspectRatio="none">
          {arrows.map((a, i) => {
            const d = window.DIR[a.dir];
            const x1 = a.fromCol + 0.5;
            const y1 = a.fromRow + 0.5;
            const x2 = x1 + d.dc;
            const y2 = y1 + d.dr;
            return (
              <line
                key={i}
                x1={x1} y1={y1} x2={x2} y2={y2}
                stroke="rgba(231,138,78,0.85)"
                strokeWidth="0.08"
                strokeLinecap="round"
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}

// ── Status bar ────────────────────────────────────────────────
function StatusBar({ mode, cursor, layerName, pending, count, message, zoom }) {
  const { coordKanji } = window;
  const c = coordKanji(cursor.col, cursor.row);
  return (
    <div className="status">
      <div className={`seg mode ${mode}`}>{
        mode === 'NORMAL'  ? '–– NORMAL ––' :
        mode === 'INSERT'  ? '–– INSERT ––' :
        mode === 'COMMAND' ? '–– COMMAND –' :
                              '–– SEARCH ––'
      }</div>
      <div className="seg coord">
        <span style={{ color: 'var(--fg3)' }}>位置</span>{' '}
        <span className="suji">{c.suji}</span>
        <span className="dan">{c.dan}</span>
      </div>
      <div className="seg layer">
        <span style={{ color: 'var(--fg3)' }}>layer</span> {layerName}
      </div>
      {typeof zoom === 'number' && (
        <div className="seg layer">
          <span style={{ color: 'var(--fg3)' }}>zoom</span>{' '}
          <span style={{ color: zoom === 1 ? 'var(--fg1)' : 'var(--aqua)' }}>
            {Math.round(zoom * 100)}%
          </span>
        </div>
      )}
      <div className="spacer" />
      {message && <div className="seg msg">{message}</div>}
      {count && <div className="seg count">×{count}</div>}
      <div className="seg pending">{pending || ''}</div>
    </div>
  );
}

// ── Board ─────────────────────────────────────────────────────
const CELL_PX = 70;

function Board({
  layer, cursor, mode, cellSize,
  searchMatches, searchIdx,
}) {
  const { coordStr, cellKey, parseKey, DIR } = window;

  // Sticky cells
  const cells = layer.cells || {};
  const arrows = layer.arrows || [];

  // Search highlight set
  const matchSet = new Set(searchMatches);

  // Column labels — top:  9 8 7 6 5 4 3 2 1  (筋)
  const colLabels = [];
  for (let c = 0; c < 9; c++) {
    const suji = 9 - c;
    colLabels.push(
      <span key={c} className={c === cursor.col ? 'cur' : ''}>{suji}</span>
    );
  }
  // Row labels — right: 一 二 ... 九 (段)
  const rowLabels = [];
  for (let r = 0; r < 9; r++) {
    rowLabels.push(
      <span key={r} className={r === cursor.row ? 'cur' : ''}>{window.KANJI_DIGITS[r]}</span>
    );
  }

  // Cells
  const cellNodes = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const k = cellKey(c, r);
      const isCur = cursor.col === c && cursor.row === r;
      const sticky = cells[k];
      const inSearch = matchSet.has(k);
      const isCurrentMatch = searchIdx >= 0
        && searchMatches[searchIdx] === k;

      let cls = 'cell';
      if (isCur) cls += ' cursor';
      else if (isCurrentMatch) cls += ' search-current';
      else if (inSearch) cls += ' search-match';

      cellNodes.push(
        <div key={k} className={cls}>
          <span className="coord">{coordStr(c, r)}</span>
          {sticky && <div className="sticky">{sticky.text}</div>}
        </div>
      );
    }
  }

  // Arrow rendering — SVG overlay over the board (sized to current zoomed cell)
  const CP = cellSize || CELL_PX;
  const arrowSvg = (
    <svg
      className="arrows-svg"
      width={9 * CP} height={9 * CP}
      viewBox={`0 0 ${9 * CP} ${9 * CP}`}
    >
      <defs>
        <marker
          id="ah" viewBox="0 0 10 10" refX="9" refY="5"
          markerWidth="7" markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#e78a4e" />
        </marker>
      </defs>
      {arrows.map((a, i) => {
        const d = DIR[a.dir];
        const x1 = a.fromCol * CP + CP / 2;
        const y1 = a.fromRow * CP + CP / 2;
        // Stop short of the to-cell center so arrowhead lands on the edge
        const inset = CP * 0.085;     // gap from origin (~6 at CP=70)
        const reach = CP - CP * 0.17; // overall length of line
        const ux = d.dc, uy = d.dr;
        const sx = x1 + ux * inset;
        const sy = y1 + uy * inset;
        const ex = x1 + ux * (inset + reach);
        const ey = y1 + uy * (inset + reach);
        return (
          <line
            key={i}
            x1={sx} y1={sy} x2={ex} y2={ey}
            stroke="#e78a4e"
            strokeWidth="2.5"
            strokeLinecap="round"
            markerEnd="url(#ah)"
          />
        );
      })}
    </svg>
  );

  return (
    <div className="board-wrap" style={{ '--cell': CP + 'px' }}>
      <div className="col-labels">{colLabels}</div>
      <div className="row-labels">{rowLabels}</div>
      <div className="board">
        {cellNodes}
        {arrowSvg}
      </div>
    </div>
  );
}

// ── Focus-mode editor (large floating editor while in INSERT) ─
function FocusEditor({ coord, value, onChange, onExit }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.focus();
      const len = ref.current.value.length;
      ref.current.setSelectionRange(len, len);
    }
  }, []);
  return (
    <div className="focus-overlay" onClick={() => onExit(true)}>
      <div className="focus-editor" onClick={(e) => e.stopPropagation()}>
        <div className="head">
          <span className="coord">{coord}</span>
          <span className="label">– INSERT –</span>
          <span className="right"><kbd>Esc</kbd> to save</span>
        </div>
        <textarea
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') { e.preventDefault(); onExit(true); }
            else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); onExit(true); }
            else if (e.key === 'Tab') e.preventDefault();
          }}
          spellCheck={false}
          placeholder="付箋の内容を入力…  (Esc で保存)"
        />
        <div className="foot">
          <span><kbd>Esc</kbd> save</span>
          <span><kbd>⌘/⌃ →</kbd> save</span>
          <span><kbd>Enter</kbd> newline</span>
        </div>
      </div>
    </div>
  );
}

function EditTextarea_unused() { return null; }

// ── Command/Search line ───────────────────────────────────────
function CmdBar({ mode, value, onChange, onSubmit, onCancel, hint }) {
  const ref = useRef(null);
  useEffect(() => {
    if (mode === 'COMMAND' || mode === 'SEARCH') {
      ref.current && ref.current.focus();
    }
  }, [mode]);

  if (mode !== 'COMMAND' && mode !== 'SEARCH') {
    return (
      <div className="cmdbar">
        <span className="hint">{hint}</span>
      </div>
    );
  }
  const prefix = mode === 'COMMAND' ? ':' : '/';
  return (
    <div className="cmdbar">
      <span className="pmpt">{prefix}</span>
      <input
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter')       { e.preventDefault(); onSubmit(); }
          else if (e.key === 'Escape') { e.preventDefault(); onCancel(); }
        }}
        spellCheck={false}
        autoComplete="off"
      />
    </div>
  );
}

// ── Help overlay ──────────────────────────────────────────────
function HelpOverlay({ onClose }) {
  useEffect(() => {
    function h(e) {
      if (e.key === 'Escape' || e.key === '?') { e.preventDefault(); onClose(); }
    }
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, [onClose]);

  return (
    <div className="overlay-bg" onClick={onClose}>
      <div className="overlay" style={{ width: 920 }} onClick={(e) => e.stopPropagation()}>
        <div className="ov-head">
          <span className="ttl">HELP</span>
          <span>shogi-notes — Vim 9×9 board</span>
          <span className="esc"><kbd>?</kbd> / <kbd>Esc</kbd> to close</span>
        </div>
        <div className="ov-body">
          <div className="help-grid">
            <div className="help-grp">
              <div className="h">Movement</div>
              <div className="r"><span className="k">h j k l</span><span className="d">← ↓ ↑ →</span></div>
              <div className="r"><span className="k">3j  5l</span><span className="d">count prefix</span></div>
              <div className="r"><span className="k">5 5</span><span className="d">jump 5五 (筋段)</span></div>
              <div className="r"><span className="k">7 6</span><span className="d">jump 7六</span></div>
              <div className="r"><span className="k">gg</span><span className="d">→ 9一 (top-left)</span></div>
              <div className="r"><span className="k">G</span><span className="d">→ 1九 (bot-right)</span></div>
            </div>
            <div className="help-grp">
              <div className="h">Stickies</div>
              <div className="r"><span className="k">i</span><span className="d">edit (Insert)</span></div>
              <div className="r"><span className="k">Esc</span><span className="d">commit & return</span></div>
              <div className="r"><span className="k">⌘/⌃-Enter</span><span className="d">commit</span></div>
              <div className="r"><span className="k">Enter</span><span className="d">newline (in INSERT)</span></div>
              <div className="r"><span className="k">x</span><span className="d">clear sticky</span></div>
              <div className="r"><span className="k">dd</span><span className="d">clear sticky + arrows</span></div>
              <div className="r"><span className="k">yy / p</span><span className="d">yank / paste</span></div>
              <div className="r"><span className="k">u / ⌃r</span><span className="d">undo / redo</span></div>
            </div>
            <div className="help-grp">
              <div className="h">Arrows</div>
              <div className="r"><span className="k">zh</span><span className="d">arrow → left neighbour</span></div>
              <div className="r"><span className="k">zj</span><span className="d">arrow → down</span></div>
              <div className="r"><span className="k">zk</span><span className="d">arrow → up</span></div>
              <div className="r"><span className="k">zl</span><span className="d">arrow → right</span></div>
              <div className="r"><span className="d">re-press to remove</span><span className="k"></span></div>
            </div>
            <div className="help-grp">
              <div className="h">Search</div>
              <div className="r"><span className="k">/text</span><span className="d">search stickies</span></div>
              <div className="r"><span className="k">n / N</span><span className="d">next / prev</span></div>
              <div className="r"><span className="k">Esc</span><span className="d">clear search</span></div>
            </div>
            <div className="help-grp">
              <div className="h">Layers</div>
              <div className="r"><span className="k">Tab</span><span className="d">next layer</span></div>
              <div className="r"><span className="k">⇧Tab</span><span className="d">prev layer</span></div>
              <div className="r"><span className="k">:layer add foo</span><span className="d">new layer</span></div>
              <div className="r"><span className="k">:layer rename x</span><span className="d">rename</span></div>
              <div className="r"><span className="k">:layer del</span><span className="d">delete current</span></div>
            </div>
            <div className="help-grp">
              <div className="h">Commands</div>
              <div className="r"><span className="k">:export</span><span className="d">open mermaid</span></div>
              <div className="r"><span className="k">:clear</span><span className="d">empty current layer</span></div>
              <div className="r"><span className="k">:help / ?</span><span className="d">this overlay</span></div>
              <div className="r"><span className="k">:55</span><span className="d">jump (alt)</span></div>
              <div className="r"><span className="k">+ / -</span><span className="d">zoom in / out</span></div>
              <div className="r"><span className="k">=</span><span className="d">zoom 100%</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Export overlay (mermaid) ──────────────────────────────────
function ExportOverlay({ layer, onClose }) {
  const txt = useMemo(() => window.exportMermaid(layer, { direction: 'TD' }), [layer]);
  const taRef = useRef(null);
  const [copied, setCopied] = React.useState(false);

  useEffect(() => {
    function h(e) {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
      if ((e.metaKey || e.ctrlKey) && e.key === 'c' && document.activeElement !== taRef.current) {
        // global ⌘C → copy
        navigator.clipboard && navigator.clipboard.writeText(txt);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
        e.preventDefault();
      }
    }
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, [txt, onClose]);

  const cells = layer.cells || {};
  const arrows = layer.arrows || [];

  return (
    <div className="overlay-bg" onClick={onClose}>
      <div className="overlay" onClick={(e) => e.stopPropagation()}>
        <div className="ov-head">
          <span className="ttl">EXPORT</span>
          <span>flowchart TD — layer: {layer.name}</span>
          <span className="esc">
            {copied ? <span style={{ color: 'var(--green)' }}>✓ copied</span>
                    : <><kbd>⌘C</kbd> copy · <kbd>Esc</kbd> close</>}
          </span>
        </div>
        <div className="ov-body">
          <div className="export-pane">
            <div className="col">
              <div className="label">mermaid source</div>
              <textarea
                ref={taRef}
                readOnly
                value={txt}
                style={{
                  flex: 1, margin: 0, padding: 14,
                  background: 'var(--bg0)',
                  border: '1px solid var(--line)', borderRadius: 4,
                  fontFamily: 'var(--mono)', fontSize: 11.5, lineHeight: 1.6,
                  color: 'var(--fg0)', resize: 'none', outline: 'none',
                }}
                onFocus={(e) => e.target.select()}
              />
            </div>
            <div className="col">
              <div className="label">preview</div>
              <div className="preview">
                {Object.keys(cells).length === 0 && arrows.length === 0 && (
                  <div style={{ color: 'var(--fg3)', fontSize: 11 }}>
                    (empty layer — add stickies with <kbd>i</kbd>)
                  </div>
                )}
                {Object.entries(cells).map(([k, v]) => {
                  const { col, row } = window.parseKey(k);
                  return (
                    <div key={k} className="prev-node">
                      <span style={{ color: 'var(--fg3)', marginRight: 8 }}>
                        {window.coordStr(col, row)}
                      </span>
                      <span>{v.text.split('\n')[0]}{v.text.includes('\n') ? '…' : ''}</span>
                    </div>
                  );
                })}
                {arrows.map((a, i) => {
                  const d = window.DIR[a.dir];
                  const fromStr = window.coordStr(a.fromCol, a.fromRow);
                  const toStr   = window.coordStr(a.fromCol + d.dc, a.fromRow + d.dr);
                  return (
                    <div key={i} className="prev-edge">
                      <span style={{ color: 'var(--orange)' }}>↳</span> {fromStr} → {toStr}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        <div className="copy-hint">
          paste into any markdown that supports <kbd>```mermaid</kbd> fences — GitHub, Obsidian, Notion, etc.
        </div>
      </div>
    </div>
  );
}

Object.assign(window, {
  TitleBar, LayersPanel, CheatSheet, Minimap, StatusBar, Board, CmdBar,
  HelpOverlay, ExportOverlay, FocusEditor,
});
