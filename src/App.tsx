import {
  Board,
  CheatSheet,
  CmdBar,
  ExportOverlay,
  FocusEditor,
  HelpOverlay,
  LayersPanel,
  Minimap,
  StatusBar,
  TitleBar,
} from './components'
import { coordStr } from './coords'
import { useSlateState } from './state'
import { BASE_CELL_PX } from './state/types'

export default function App() {
  const s = useSlateState()
  const activeLayer = s.layers[s.activeIdx]
  const cursorCoord = coordStr(s.cursor.col, s.cursor.row)
  const countDisplay = (s.pendingBuf.match(/^\d+/) || [''])[0]

  return (
    <div className="win">
      <TitleBar
        mode={s.mode}
        layerName={activeLayer.name}
        cursorCoord={cursorCoord}
      />
      <div className="body">
        <LayersPanel
          layers={s.layers}
          activeIdx={s.activeIdx}
          onPick={(i) => s.setActiveIdx(i)}
        />
        <div className="center">
          <div className="center-pad">
            <Board
              layer={activeLayer}
              cursor={s.cursor}
              mode={s.mode}
              cellSize={Math.round(BASE_CELL_PX * s.zoom)}
              searchMatches={s.searchMatches}
              searchIdx={s.searchIdx}
            />
            {s.mode === 'INSERT' && (
              <FocusEditor
                coord={cursorCoord}
                value={s.editBuffer}
                onChange={s.setEditBuffer}
                onExit={s.exitInsert}
              />
            )}
          </div>
          <CmdBar
            mode={s.mode}
            value={s.cmdValue}
            onChange={s.setCmdValue}
            onSubmit={s.submitCmd}
            onCancel={s.cancelCmd}
            hint={
              s.mode === 'NORMAL'
                ? s.pendingBuf
                  ? `… ${s.pendingBuf}`
                  : ''
                : ''
            }
          />
        </div>
        <div className="panel right">
          <Minimap layer={activeLayer} cursor={s.cursor} />
          <CheatSheet />
        </div>
        <StatusBar
          mode={s.mode}
          cursor={s.cursor}
          layerName={activeLayer.name}
          pending={s.pendingBuf}
          count={countDisplay && countDisplay.length >= 1 ? countDisplay : ''}
          message={s.message}
          zoom={s.zoom}
        />
      </div>

      {s.showHelp && <HelpOverlay onClose={() => s.setShowHelp(false)} />}
      {s.showExport && (
        <ExportOverlay
          layer={activeLayer}
          onClose={() => s.setShowExport(false)}
        />
      )}
    </div>
  )
}
