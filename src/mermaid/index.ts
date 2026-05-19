import type { Dir } from '../key-engine/types'
import { DIR, cellKey, colToSuji, coordStr, parseKey, rowToDan } from '../coords'

export interface MermaidLayer {
  cells?: Record<string, { text: string }>
  arrows?: { fromCol: number; fromRow: number; dir: Dir }[]
}

export function exportMermaid(
  layer: MermaidLayer,
  opts: { direction?: string } = { direction: 'TD' },
): string {
  const cells = layer.cells || {}
  const arrows = layer.arrows || []
  const nodeSet = new Set<string>()

  Object.keys(cells).forEach((k) => nodeSet.add(k))

  arrows.forEach((a) => {
    const fromK = cellKey(a.fromCol, a.fromRow)
    const toK = cellKey(a.fromCol + DIR[a.dir].dc, a.fromRow + DIR[a.dir].dr)
    nodeSet.add(fromK)
    nodeSet.add(toK)
  })

  const lines: string[] = []
  lines.push(`flowchart ${opts.direction || 'TD'}`)

  const nodeId = (key: string): string => {
    const { col, row } = parseKey(key)
    return `n${colToSuji(col)}${rowToDan(row)}`
  }

  // 安定 diff のためノードを row 昇順 → col 昇順でソート(03 §10)。
  const nodes = [...nodeSet].sort((a, b) => {
    const A = parseKey(a)
    const B = parseKey(b)
    return A.row - B.row || A.col - B.col
  })

  nodes.forEach((k) => {
    const { col, row } = parseKey(k)
    const label = cells[k] && cells[k].text ? cells[k].text : coordStr(col, row)
    const safe = label.replace(/"/g, '#quot;').replace(/\n/g, '<br/>')
    lines.push(`    ${nodeId(k)}["${safe}"]`)
  })

  arrows.forEach((a) => {
    const fromK = cellKey(a.fromCol, a.fromRow)
    const toK = cellKey(a.fromCol + DIR[a.dir].dc, a.fromRow + DIR[a.dir].dr)
    lines.push(`    ${nodeId(fromK)} --> ${nodeId(toK)}`)
  })

  return lines.join('\n')
}
