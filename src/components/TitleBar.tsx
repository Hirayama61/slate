import type { Mode } from '../state/types'

interface TitleBarProps {
  mode: Mode
  layerName: string
  cursorCoord: string
}

// ブランド名は "Slate"(02 ブランド脚注。プロトタイプの "shogi-notes" を差替)。
export function TitleBar({ layerName, cursorCoord }: TitleBarProps) {
  return (
    <div className="titlebar">
      <div className="tl-lights">
        <div className="tl-dot tl-r" />
        <div className="tl-dot tl-y" />
        <div className="tl-dot tl-g" />
      </div>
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
