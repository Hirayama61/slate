import { useEffect } from 'react'

interface HelpOverlayProps {
  onClose: () => void
}

export function HelpOverlay({ onClose }: HelpOverlayProps) {
  useEffect(() => {
    function h(e: KeyboardEvent) {
      if (e.key === 'Escape' || e.key === '?') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', h, true)
    return () => window.removeEventListener('keydown', h, true)
  }, [onClose])

  return (
    <div className="overlay-bg" onClick={onClose}>
      <div
        className="overlay"
        style={{ width: 920 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ov-head">
          <span className="ttl">HELP</span>
          <span>Slate — Vim 9×9 board</span>
          <span className="esc">
            <kbd>?</kbd> / <kbd>Esc</kbd> to close
          </span>
        </div>
        <div className="ov-body">
          <div className="help-grid">
            <div className="help-grp">
              <div className="h">Movement</div>
              <div className="r">
                <span className="k">h j k l</span>
                <span className="d">← ↓ ↑ →</span>
              </div>
              <div className="r">
                <span className="k">3j  5l</span>
                <span className="d">count prefix</span>
              </div>
              <div className="r">
                <span className="k">5 5</span>
                <span className="d">jump 5五 (筋段)</span>
              </div>
              <div className="r">
                <span className="k">7 6</span>
                <span className="d">jump 7六</span>
              </div>
              <div className="r">
                <span className="k">gg</span>
                <span className="d">→ 9一 (top-left)</span>
              </div>
              <div className="r">
                <span className="k">G</span>
                <span className="d">→ 1九 (bot-right)</span>
              </div>
            </div>
            <div className="help-grp">
              <div className="h">Stickies</div>
              <div className="r">
                <span className="k">i</span>
                <span className="d">edit (Insert)</span>
              </div>
              <div className="r">
                <span className="k">Esc</span>
                <span className="d">commit & return</span>
              </div>
              <div className="r">
                <span className="k">⌘/⌃-Enter</span>
                <span className="d">commit</span>
              </div>
              <div className="r">
                <span className="k">Enter</span>
                <span className="d">newline (in INSERT)</span>
              </div>
              <div className="r">
                <span className="k">x</span>
                <span className="d">clear sticky</span>
              </div>
              <div className="r">
                <span className="k">dd</span>
                <span className="d">clear sticky + arrows</span>
              </div>
              <div className="r">
                <span className="k">yy / p</span>
                <span className="d">yank / paste</span>
              </div>
              <div className="r">
                <span className="k">u / ⌃r</span>
                <span className="d">undo / redo</span>
              </div>
            </div>
            <div className="help-grp">
              <div className="h">Arrows</div>
              <div className="r">
                <span className="k">zh</span>
                <span className="d">arrow → left neighbour</span>
              </div>
              <div className="r">
                <span className="k">zj</span>
                <span className="d">arrow → down</span>
              </div>
              <div className="r">
                <span className="k">zk</span>
                <span className="d">arrow → up</span>
              </div>
              <div className="r">
                <span className="k">zl</span>
                <span className="d">arrow → right</span>
              </div>
              <div className="r">
                <span className="d">re-press to remove</span>
                <span className="k"></span>
              </div>
            </div>
            <div className="help-grp">
              <div className="h">Search</div>
              <div className="r">
                <span className="k">/text</span>
                <span className="d">search stickies</span>
              </div>
              <div className="r">
                <span className="k">n / N</span>
                <span className="d">next / prev</span>
              </div>
              <div className="r">
                <span className="k">Esc</span>
                <span className="d">clear search</span>
              </div>
            </div>
            <div className="help-grp">
              <div className="h">Layers</div>
              <div className="r">
                <span className="k">Tab</span>
                <span className="d">next layer</span>
              </div>
              <div className="r">
                <span className="k">⇧Tab</span>
                <span className="d">prev layer</span>
              </div>
              <div className="r">
                <span className="k">:layer add foo</span>
                <span className="d">new layer</span>
              </div>
              <div className="r">
                <span className="k">:layer rename x</span>
                <span className="d">rename</span>
              </div>
              <div className="r">
                <span className="k">:layer del</span>
                <span className="d">delete current</span>
              </div>
            </div>
            <div className="help-grp">
              <div className="h">Commands</div>
              <div className="r">
                <span className="k">:export</span>
                <span className="d">open mermaid</span>
              </div>
              <div className="r">
                <span className="k">:clear</span>
                <span className="d">empty current layer</span>
              </div>
              <div className="r">
                <span className="k">:help / ?</span>
                <span className="d">this overlay</span>
              </div>
              <div className="r">
                <span className="k">:55</span>
                <span className="d">jump (alt)</span>
              </div>
              <div className="r">
                <span className="k">+ / -</span>
                <span className="d">zoom in / out</span>
              </div>
              <div className="r">
                <span className="k">=</span>
                <span className="d">zoom 100%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
