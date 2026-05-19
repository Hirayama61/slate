import { describe, expect, it } from 'vitest'
import type { Layer } from '../state/types'
import { MAX_HISTORY, cloneLayers, popRedo, popUndo, pushHistory } from './index'

const layer = (id: string, text: string): Layer => ({
  id,
  name: id,
  cells: { '4,4': { text } },
  arrows: [{ fromCol: 4, fromRow: 4, dir: 'l' }],
})

describe('cloneLayers — deep enough (prototype fidelity)', () => {
  it('cells values and arrow elements are fresh references', () => {
    const src = [layer('L1', 'hello')]
    const clone = cloneLayers(src)

    expect(clone).toEqual(src)
    expect(clone[0]).not.toBe(src[0])
    expect(clone[0].cells['4,4']).not.toBe(src[0].cells['4,4'])
    expect(clone[0].arrows[0]).not.toBe(src[0].arrows[0])
  })

  it('mutating source does not leak into clone', () => {
    const src = [layer('L1', 'hello')]
    const clone = cloneLayers(src)

    src[0].cells['4,4'].text = 'changed'
    src[0].arrows[0].dir = 'h'
    src[0].name = 'renamed'

    expect(clone[0].cells['4,4'].text).toBe('hello')
    expect(clone[0].arrows[0].dir).toBe('l')
    expect(clone[0].name).toBe('L1')
  })

  it('mutating clone does not leak into source', () => {
    const src = [layer('L1', 'hello')]
    const clone = cloneLayers(src)

    clone[0].cells['4,4'].text = 'changed'

    expect(src[0].cells['4,4'].text).toBe('hello')
  })

  it('handles missing cells/arrows', () => {
    const src = [{ id: 'L', name: 'L' } as unknown as Layer]
    expect(cloneLayers(src)).toEqual([{ id: 'L', name: 'L', cells: {}, arrows: [] }])
  })
})

describe('pushHistory', () => {
  it('pushes a snapshot onto undo and clears redo', () => {
    const layers = [layer('L1', 'a')]
    const { undo, redo } = pushHistory([], layers)

    expect(undo).toHaveLength(1)
    expect(undo[0]).toEqual(layers)
    expect(undo[0][0]).not.toBe(layers[0])
    expect(redo).toEqual([])
  })

  it('snapshot is decoupled from later layer mutation', () => {
    const layers = [layer('L1', 'a')]
    const { undo } = pushHistory([], layers)
    layers[0].cells['4,4'].text = 'mutated'
    expect(undo[0][0].cells['4,4'].text).toBe('a')
  })

  it('drops oldest beyond MAX_HISTORY', () => {
    let undo: Layer[][] = []
    for (let i = 0; i < MAX_HISTORY; i++) {
      undo = pushHistory(undo, [layer(`L${i}`, String(i))]).undo
    }
    expect(undo).toHaveLength(MAX_HISTORY)

    const after = pushHistory(undo, [layer('Lnew', 'new')]).undo
    expect(after).toHaveLength(MAX_HISTORY)
    expect(after[0][0].id).toBe('L1')
    expect(after[MAX_HISTORY - 1][0].id).toBe('Lnew')
  })

  it('respects custom maxHistory', () => {
    let undo: Layer[][] = []
    for (let i = 0; i < 5; i++) {
      undo = pushHistory(undo, [layer(`L${i}`, String(i))], 3).undo
    }
    expect(undo).toHaveLength(3)
    expect(undo[0][0].id).toBe('L2')
  })
})

describe('popUndo / popRedo', () => {
  it('popUndo on empty stack returns null', () => {
    expect(popUndo([], [], [layer('cur', 'x')])).toBeNull()
  })

  it('popRedo on empty stack returns null', () => {
    expect(popRedo([], [], [layer('cur', 'x')])).toBeNull()
  })

  it('popUndo moves current into redo and restores last snapshot', () => {
    const snap = [layer('old', 'old')]
    const current = [layer('cur', 'cur')]
    const r = popUndo([snap], [], current)

    expect(r).not.toBeNull()
    expect(r!.layers).toEqual(snap)
    expect(r!.undo).toEqual([])
    expect(r!.redo).toHaveLength(1)
    expect(r!.redo[0]).toEqual(current)
    expect(r!.redo[0][0]).not.toBe(current[0])
  })

  it('popRedo is symmetric with popUndo', () => {
    const snap = [layer('old', 'old')]
    const current = [layer('cur', 'cur')]
    const r = popRedo([], [snap], current)

    expect(r).not.toBeNull()
    expect(r!.layers).toEqual(snap)
    expect(r!.redo).toEqual([])
    expect(r!.undo).toHaveLength(1)
    expect(r!.undo[0]).toEqual(current)
  })

  it('push → popUndo round-trip restores prior state', () => {
    const v1 = [layer('L', 'v1')]
    const { undo } = pushHistory([], v1)
    const v2 = [layer('L', 'v2')]

    const back = popUndo(undo, [], v2)
    expect(back).not.toBeNull()
    expect(back!.layers[0].cells['4,4'].text).toBe('v1')

    const fwd = popRedo(back!.undo, back!.redo, back!.layers)
    expect(fwd).not.toBeNull()
    expect(fwd!.layers[0].cells['4,4'].text).toBe('v2')
  })

  it('depth-60 boundary: 61st push keeps length 60 and drops first', () => {
    let undo: Layer[][] = []
    for (let i = 0; i <= MAX_HISTORY; i++) {
      undo = pushHistory(undo, [layer(`L${i}`, String(i))]).undo
    }
    expect(undo).toHaveLength(MAX_HISTORY)
    expect(undo[0][0].id).toBe('L1')
  })
})
