import { DIR } from '../coords'
import type { Layer } from '../state/types'

interface MinimapProps {
  layer: Layer
  cursor: { col: number; row: number }
}

export function Minimap({ layer, cursor }: MinimapProps) {
  const cells = layer.cells || {}
  const arrows = layer.arrows || []

  const items = []
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const k = `${c},${r}`
      const has = !!cells[k]
      const cur = cursor.col === c && cursor.row === r
      items.push(
        <div
          key={k}
          className={`mm-cell ${has ? 'has' : ''} ${cur ? 'cur' : ''}`}
        />,
      )
    }
  }

  return (
    <div className="minimap">
      <div
        className="panel-h"
        style={{ padding: '0 0 8px', borderBottom: 'none' }}
      >
        <span className="dot" /> Minimap
      </div>
      <div className="mm-grid">
        {items}
        <svg className="mm-svg" viewBox="0 0 9 9" preserveAspectRatio="none">
          {arrows.map((a, i) => {
            const d = DIR[a.dir]
            const x1 = a.fromCol + 0.5
            const y1 = a.fromRow + 0.5
            const x2 = x1 + d.dc
            const y2 = y1 + d.dr
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="rgba(231,138,78,0.85)"
                strokeWidth="0.08"
                strokeLinecap="round"
              />
            )
          })}
        </svg>
      </div>
    </div>
  )
}
