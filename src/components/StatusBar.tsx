import { coordKanji } from '../coords'
import type { Mode } from '../state/types'

interface StatusBarProps {
  mode: Mode
  cursor: { col: number; row: number }
  layerName: string
  pending: string
  count: string
  message: string
  zoom?: number
}

const MODE_LABEL: Record<Mode, string> = {
  NORMAL: '–– NORMAL ––',
  INSERT: '–– INSERT ––',
  COMMAND: '–– COMMAND –',
  SEARCH: '–– SEARCH ––',
}

export function StatusBar({
  mode,
  cursor,
  layerName,
  pending,
  count,
  message,
  zoom,
}: StatusBarProps) {
  const c = coordKanji(cursor.col, cursor.row)
  return (
    <div className="status">
      <div className={`seg mode ${mode}`}>{MODE_LABEL[mode]}</div>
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
  )
}
