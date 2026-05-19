import { describe, expect, it } from 'vitest'
import { matchBuffer } from './index'

describe('matchBuffer — empty', () => {
  it('empty buffer is pending', () => {
    expect(matchBuffer('')).toEqual({ kind: 'pending' })
  })
})

describe('matchBuffer — JUMP (^[1-9][1-9]$)', () => {
  it('55 → JUMP 5,5', () => {
    expect(matchBuffer('55')).toEqual({
      kind: 'done',
      cmd: { type: 'JUMP', suji: 5, dan: 5 },
    })
  })

  it('11 / 99 corners', () => {
    expect(matchBuffer('11')).toEqual({
      kind: 'done',
      cmd: { type: 'JUMP', suji: 1, dan: 1 },
    })
    expect(matchBuffer('99')).toEqual({
      kind: 'done',
      cmd: { type: 'JUMP', suji: 9, dan: 9 },
    })
  })

  it('order dependency: 55 resolves as JUMP, not MOVE 5j', () => {
    const r = matchBuffer('55')
    expect(r.kind).toBe('done')
    if (r.kind === 'done') expect(r.cmd.type).toBe('JUMP')
  })
})

describe('matchBuffer — MOVE (^([1-9]\\d*)?[hjkl]$)', () => {
  it('bare direction has count 1', () => {
    for (const d of ['h', 'j', 'k', 'l'] as const) {
      expect(matchBuffer(d)).toEqual({
        kind: 'done',
        cmd: { type: 'MOVE', count: 1, dir: d },
      })
    }
  })

  it('count prefix', () => {
    expect(matchBuffer('3j')).toEqual({
      kind: 'done',
      cmd: { type: 'MOVE', count: 3, dir: 'j' },
    })
    expect(matchBuffer('12k')).toEqual({
      kind: 'done',
      cmd: { type: 'MOVE', count: 12, dir: 'k' },
    })
    expect(matchBuffer('19j')).toEqual({
      kind: 'done',
      cmd: { type: 'MOVE', count: 19, dir: 'j' },
    })
  })
})

describe('matchBuffer — X / DD / YY with optional count prefix', () => {
  it('X: x and 3x', () => {
    expect(matchBuffer('x')).toEqual({ kind: 'done', cmd: { type: 'X' } })
    expect(matchBuffer('3x')).toEqual({ kind: 'done', cmd: { type: 'X' } })
  })

  it('DD: dd and 5dd', () => {
    expect(matchBuffer('dd')).toEqual({ kind: 'done', cmd: { type: 'DD' } })
    expect(matchBuffer('5dd')).toEqual({ kind: 'done', cmd: { type: 'DD' } })
  })

  it('YY: yy and 2yy', () => {
    expect(matchBuffer('yy')).toEqual({ kind: 'done', cmd: { type: 'YY' } })
    expect(matchBuffer('2yy')).toEqual({ kind: 'done', cmd: { type: 'YY' } })
  })
})

describe('matchBuffer — P (no count)', () => {
  it('p → P', () => {
    expect(matchBuffer('p')).toEqual({ kind: 'done', cmd: { type: 'P' } })
  })

  it('2p is not accepted as done', () => {
    // 2 は count pending、2p は P 文法外。reject となる。
    expect(matchBuffer('2p')).toEqual({ kind: 'reject' })
  })
})

describe('matchBuffer — exact-match single commands', () => {
  it('gg / G / u', () => {
    expect(matchBuffer('gg')).toEqual({
      kind: 'done',
      cmd: { type: 'JUMP_HOME' },
    })
    expect(matchBuffer('G')).toEqual({
      kind: 'done',
      cmd: { type: 'JUMP_END' },
    })
    expect(matchBuffer('u')).toEqual({ kind: 'done', cmd: { type: 'UNDO' } })
  })

  it('i and a are the same INSERT command', () => {
    expect(matchBuffer('i')).toEqual({ kind: 'done', cmd: { type: 'INSERT' } })
    expect(matchBuffer('a')).toEqual({ kind: 'done', cmd: { type: 'INSERT' } })
  })

  it('/ : ? n N', () => {
    expect(matchBuffer('/')).toEqual({
      kind: 'done',
      cmd: { type: 'SEARCH_MODE' },
    })
    expect(matchBuffer(':')).toEqual({
      kind: 'done',
      cmd: { type: 'CMD_MODE' },
    })
    expect(matchBuffer('?')).toEqual({ kind: 'done', cmd: { type: 'HELP' } })
    expect(matchBuffer('n')).toEqual({
      kind: 'done',
      cmd: { type: 'SEARCH_NEXT', dir: 1 },
    })
    expect(matchBuffer('N')).toEqual({
      kind: 'done',
      cmd: { type: 'SEARCH_NEXT', dir: -1 },
    })
  })
})

describe('matchBuffer — ARROW (^z([hjkl])$)', () => {
  it('zh zj zk zl', () => {
    for (const d of ['h', 'j', 'k', 'l'] as const) {
      expect(matchBuffer(`z${d}`)).toEqual({
        kind: 'done',
        cmd: { type: 'ARROW', dir: d },
      })
    }
  })
})

describe('matchBuffer — pending prefixes (03 §2.2)', () => {
  it('single count digit is pending', () => {
    // 2桁はすべて `^[1-9][1-9]$`(JUMP)が先に解決するため(03 §2.1 評価順1)、
    // 純粋な count pending は 1 桁のみ。
    expect(matchBuffer('5')).toEqual({ kind: 'pending' })
    expect(matchBuffer('1')).toEqual({ kind: 'pending' })
    expect(matchBuffer('9')).toEqual({ kind: 'pending' })
  })

  it('d / y waiting for second char', () => {
    expect(matchBuffer('d')).toEqual({ kind: 'pending' })
    expect(matchBuffer('5d')).toEqual({ kind: 'pending' })
    expect(matchBuffer('y')).toEqual({ kind: 'pending' })
    expect(matchBuffer('3y')).toEqual({ kind: 'pending' })
  })

  it('g waiting for gg, z waiting for direction', () => {
    expect(matchBuffer('g')).toEqual({ kind: 'pending' })
    expect(matchBuffer('z')).toEqual({ kind: 'pending' })
  })

  it('boundary: single 5 is pending, 55 is done', () => {
    expect(matchBuffer('5')).toEqual({ kind: 'pending' })
    expect(matchBuffer('55').kind).toBe('done')
  })
})

describe('matchBuffer — reject', () => {
  it('unknown / invalid sequences reject', () => {
    expect(matchBuffer('q')).toEqual({ kind: 'reject' })
    expect(matchBuffer('zx')).toEqual({ kind: 'reject' })
    expect(matchBuffer('0')).toEqual({ kind: 'reject' })
    expect(matchBuffer('5q')).toEqual({ kind: 'reject' })
    expect(matchBuffer('gx')).toEqual({ kind: 'reject' })
  })

  it('reject then fresh single-key retry (state-layer behaviour documented)', () => {
    // app.jsx: reject 時はバッファをクリアし、現キー単独で再試行する。
    // エンジンは reject を返すのみ。単キー再試行の結果も検証する。
    expect(matchBuffer('xq')).toEqual({ kind: 'reject' })
    expect(matchBuffer('q')).toEqual({ kind: 'reject' })
    expect(matchBuffer('j')).toEqual({
      kind: 'done',
      cmd: { type: 'MOVE', count: 1, dir: 'j' },
    })
  })
})
