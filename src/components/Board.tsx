import { DIR, KANJI_DIGITS, cellKey, coordStr } from '../coords'
import type { Layer, Mode } from '../state/types'

const CELL_PX = 70

interface BoardProps {
  layer: Layer
  cursor: { col: number; row: number }
  mode: Mode
  cellSize: number
  searchMatches: string[]
  searchIdx: number
}

export function Board({
  layer,
  cursor,
  cellSize,
  searchMatches,
  searchIdx,
}: BoardProps) {
  const cells = layer.cells || {}
  const arrows = layer.arrows || []
  const matchSet = new Set(searchMatches)

  const colLabels = []
  for (let c = 0; c < 9; c++) {
    const suji = 9 - c
    colLabels.push(
      <span key={c} className={c === cursor.col ? 'cur' : ''}>
        {suji}
      </span>,
    )
  }
  const rowLabels = []
  for (let r = 0; r < 9; r++) {
    rowLabels.push(
      <span key={r} className={r === cursor.row ? 'cur' : ''}>
        {KANJI_DIGITS[r]}
      </span>,
    )
  }

  const cellNodes = []
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const k = cellKey(c, r)
      const isCur = cursor.col === c && cursor.row === r
      const sticky = cells[k]
      const inSearch = matchSet.has(k)
      const isCurrentMatch = searchIdx >= 0 && searchMatches[searchIdx] === k

      let cls = 'cell'
      if (isCur) cls += ' cursor'
      else if (isCurrentMatch) cls += ' search-current'
      else if (inSearch) cls += ' search-match'

      cellNodes.push(
        <div key={k} className={cls}>
          <span className="coord">{coordStr(c, r)}</span>
          {sticky && <div className="sticky">{sticky.text}</div>}
        </div>,
      )
    }
  }

  const CP = cellSize || CELL_PX
  const arrowSvg = (
    <svg
      className="arrows-svg"
      width={9 * CP}
      height={9 * CP}
      viewBox={`0 0 ${9 * CP} ${9 * CP}`}
    >
      <defs>
        <marker
          id="ah"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#e78a4e" />
        </marker>
      </defs>
      {arrows.map((a, i) => {
        const d = DIR[a.dir]
        const cx = a.fromCol * CP + CP / 2
        const cy = a.fromRow * CP + CP / 2
        const ux = d.dc
        const uy = d.dr
        // 1 マス 1 コンテンツ + 矢印は升中心に長めに描く方針(ユーザー指示
        // 2026-05-20)。線は升中心を中点として両側に half_len 伸ばし、矢じりが
        // 升縁手前に着地する。隣接升を貫かないため重なりは構造的に発生しない。
        const halfLen = CP * 0.28
        const sx = cx - ux * halfLen
        const sy = cy - uy * halfLen
        const ex = cx + ux * halfLen
        const ey = cy + uy * halfLen
        return (
          <line
            key={i}
            x1={sx}
            y1={sy}
            x2={ex}
            y2={ey}
            stroke="#e78a4e"
            strokeWidth="2.5"
            strokeLinecap="round"
            markerEnd="url(#ah)"
          />
        )
      })}
    </svg>
  )

  return (
    <div
      className="board-wrap"
      style={{ '--cell': CP + 'px' } as React.CSSProperties}
    >
      <div className="col-labels">{colLabels}</div>
      <div className="row-labels">{rowLabels}</div>
      <div className="board">
        {cellNodes}
        {arrowSvg}
      </div>
    </div>
  )
}
