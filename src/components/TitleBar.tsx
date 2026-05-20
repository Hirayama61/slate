import type { Mode } from '../state/types'

interface TitleBarProps {
  mode: Mode
  layerName: string
  cursorCoord: string
}

// Tauri shell では OS native traffic lights が描画されるため faux lights を
// 二重描画にしない(tauri.conf.json: titleBarStyle=Overlay)。Web では
// 従来どおりプロトタイプの faux lights を維持(NFR-2 視覚一致)。
// ブランド名は "Slate"(02 ブランド脚注。プロトタイプの "shogi-notes" を差替)。
const isTauri =
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

export function TitleBar({ layerName, cursorCoord }: TitleBarProps) {
  return (
    <div className="titlebar">
      {!isTauri && (
        <div className="tl-lights">
          <div className="tl-dot tl-r" />
          <div className="tl-dot tl-y" />
          <div className="tl-dot tl-g" />
        </div>
      )}
      <div className="tt">
        <span className="b">Slate</span>
        <span className="sep">·</span>
        <span>{layerName}</span>
        <span className="sep">·</span>
        <span className="mod">{cursorCoord}</span>
      </div>
    </div>
  )
}
