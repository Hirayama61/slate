import { useEffect, useMemo, useRef, useState } from 'react'
import { DIR, coordStr, parseKey } from '../coords'
import { exportMermaid } from '../mermaid'
import type { Layer } from '../state/types'

interface ExportOverlayProps {
  layer: Layer
  onClose: () => void
}

export function ExportOverlay({ layer, onClose }: ExportOverlayProps) {
  const txt = useMemo(
    () => exportMermaid(layer, { direction: 'TD' }),
    [layer],
  )
  const taRef = useRef<HTMLTextAreaElement>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    function h(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key === 'c' &&
        document.activeElement !== taRef.current
      ) {
        navigator.clipboard && navigator.clipboard.writeText(txt)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
        e.preventDefault()
      }
    }
    window.addEventListener('keydown', h, true)
    return () => window.removeEventListener('keydown', h, true)
  }, [txt, onClose])

  const cells = layer.cells || {}
  const arrows = layer.arrows || []

  return (
    <div className="overlay-bg" onClick={onClose}>
      <div className="overlay" onClick={(e) => e.stopPropagation()}>
        <div className="ov-head">
          <span className="ttl">EXPORT</span>
          <span>flowchart TD — layer: {layer.name}</span>
          <span className="esc">
            {copied ? (
              <span style={{ color: 'var(--green)' }}>✓ copied</span>
            ) : (
              <>
                <kbd>⌘C</kbd> copy · <kbd>Esc</kbd> close
              </>
            )}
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
                  flex: 1,
                  margin: 0,
                  padding: 14,
                  background: 'var(--bg0)',
                  border: '1px solid var(--line)',
                  borderRadius: 4,
                  fontFamily: 'var(--mono)',
                  fontSize: 11.5,
                  lineHeight: 1.6,
                  color: 'var(--fg0)',
                  resize: 'none',
                  outline: 'none',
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
                  const { col, row } = parseKey(k)
                  return (
                    <div key={k} className="prev-node">
                      <span style={{ color: 'var(--fg3)', marginRight: 8 }}>
                        {coordStr(col, row)}
                      </span>
                      <span>
                        {v.text.split('\n')[0]}
                        {v.text.includes('\n') ? '…' : ''}
                      </span>
                    </div>
                  )
                })}
                {arrows.map((a, i) => {
                  const d = DIR[a.dir]
                  const fromStr = coordStr(a.fromCol, a.fromRow)
                  const toStr = coordStr(a.fromCol + d.dc, a.fromRow + d.dr)
                  return (
                    <div key={i} className="prev-edge">
                      <span style={{ color: 'var(--orange)' }}>↳</span>{' '}
                      {fromStr} → {toStr}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
        <div className="copy-hint">
          paste into any markdown that supports <kbd>```mermaid</kbd> fences —
          GitHub, Obsidian, Notion, etc.
        </div>
      </div>
    </div>
  )
}
