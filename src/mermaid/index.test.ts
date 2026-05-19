import { describe, expect, it } from 'vitest'
import { type MermaidLayer, exportMermaid } from './index'

describe('exportMermaid — empty layer', () => {
  it('empty cells/arrows → header only', () => {
    expect(exportMermaid({ cells: {}, arrows: [] })).toBe('flowchart TD')
  })

  it('undefined cells/arrows → header only', () => {
    expect(exportMermaid({})).toBe('flowchart TD')
  })
})

describe('exportMermaid — node set (stickies ∪ arrow endpoints)', () => {
  it('stickies only', () => {
    const layer: MermaidLayer = {
      cells: { '4,4': { text: 'mid' } },
      arrows: [],
    }
    expect(exportMermaid(layer)).toBe('flowchart TD\n    n55["mid"]')
  })

  it('arrows only add both endpoints as coord-labeled nodes', () => {
    const layer: MermaidLayer = {
      cells: {},
      arrows: [{ fromCol: 4, fromRow: 4, dir: 'l' }],
    }
    // from (4,4)=5五 → to (5,4)=4五
    expect(exportMermaid(layer)).toBe(
      'flowchart TD\n    n55["5五"]\n    n45["4五"]\n    n55 --> n45',
    )
  })

  it('stickies ∪ arrow endpoints', () => {
    const layer: MermaidLayer = {
      cells: { '4,4': { text: 'A' } },
      arrows: [{ fromCol: 4, fromRow: 4, dir: 'j' }],
    }
    // from (4,4)=5五 has sticky, to (4,5)=5六 coord label
    expect(exportMermaid(layer)).toBe(
      'flowchart TD\n    n55["A"]\n    n56["5六"]\n    n55 --> n56',
    )
  })
})

describe('exportMermaid — sort order row→col', () => {
  it('nodes sorted by A.row - B.row || A.col - B.col', () => {
    const layer: MermaidLayer = {
      cells: {
        '8,8': { text: 'd' },
        '0,0': { text: 'a' },
        '5,0': { text: 'b' },
        '0,3': { text: 'c' },
      },
      arrows: [],
    }
    expect(exportMermaid(layer)).toMatchInlineSnapshot(`
      "flowchart TD
          n91["a"]
          n41["b"]
          n94["c"]
          n19["d"]"
    `)
  })
})

describe('exportMermaid — escaping', () => {
  it('quotes → #quot; and newlines → <br/>', () => {
    const layer: MermaidLayer = {
      cells: { '4,4': { text: 'say "hi"\nline2' } },
      arrows: [],
    }
    expect(exportMermaid(layer)).toBe(
      'flowchart TD\n    n55["say #quot;hi#quot;<br/>line2"]',
    )
  })
})

describe('exportMermaid — direction option', () => {
  it('default TD', () => {
    expect(exportMermaid({}).startsWith('flowchart TD')).toBe(true)
  })

  it('explicit LR', () => {
    expect(exportMermaid({}, { direction: 'LR' })).toBe('flowchart LR')
  })

  it('falls back to TD when direction empty', () => {
    expect(exportMermaid({}, { direction: '' })).toBe('flowchart TD')
  })
})

describe('exportMermaid — spec §10 example snapshot', () => {
  it('matches 03 §10 shaped output', () => {
    const layer: MermaidLayer = {
      cells: {
        '4,0': { text: 'text content' },
        '4,4': { text: 'multi-line\nnote' },
      },
      arrows: [{ fromCol: 4, fromRow: 0, dir: 'j' }],
    }
    expect(exportMermaid(layer)).toMatchInlineSnapshot(`
      "flowchart TD
          n51["text content"]
          n52["5二"]
          n55["multi-line<br/>note"]
          n51 --> n52"
    `)
  })
})
