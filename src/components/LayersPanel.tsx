import type { Layer } from '../state/types'

interface LayersPanelProps {
  layers: Layer[]
  activeIdx: number
  onPick: (i: number) => void
}

export function LayersPanel({ layers, activeIdx, onPick }: LayersPanelProps) {
  return (
    <div className="panel left">
      <div className="panel-h">
        <span className="dot" /> Layers
      </div>
      <div className="layers">
        {layers.map((L, i) => {
          const count = Object.keys(L.cells || {}).length
          const arrows = (L.arrows || []).length
          return (
            <div
              key={L.id}
              className={`layer ${i === activeIdx ? 'active' : ''}`}
              onClick={() => onPick(i)}
            >
              <span className="idx">{i + 1}</span>
              <span className="nm">{L.name}</span>
              <span className="count">
                {count}·{arrows}
              </span>
            </div>
          )
        })}
      </div>
      <div className="layers-foot">
        <div>
          <kbd>Tab</kbd> / <kbd>⇧Tab</kbd> cycle
        </div>
        <div>
          <kbd>:layer add</kbd> name
        </div>
        <div>
          <kbd>:layer del</kbd>
        </div>
        <div>
          <kbd>:layer rename</kbd> name
        </div>
      </div>
    </div>
  )
}
