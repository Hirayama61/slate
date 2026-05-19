import type { Dir, MatchResult } from './types'

export type { Command, Dir, MatchResult } from './types'

// 評価順は仕様(03 §2.1)に従い順序依存あり。先頭の `^[1-9][1-9]$` を
// MOVE(`Nj` 等)より先に判定することで `55` が JUMP として解決される。
export function matchBuffer(buf: string): MatchResult {
  if (!buf) return { kind: 'pending' }

  if (/^[1-9][1-9]$/.test(buf)) {
    const suji = parseInt(buf[0], 10)
    const dan = parseInt(buf[1], 10)
    return { kind: 'done', cmd: { type: 'JUMP', suji, dan } }
  }

  const moveM = buf.match(/^([1-9]\d*)?([hjkl])$/)
  if (moveM) {
    return {
      kind: 'done',
      cmd: {
        type: 'MOVE',
        count: moveM[1] ? parseInt(moveM[1], 10) : 1,
        dir: moveM[2] as Dir,
      },
    }
  }

  if (/^([1-9]\d*)?x$/.test(buf)) {
    return { kind: 'done', cmd: { type: 'X' } }
  }

  if (/^([1-9]\d*)?dd$/.test(buf)) {
    return { kind: 'done', cmd: { type: 'DD' } }
  }

  if (/^([1-9]\d*)?yy$/.test(buf)) {
    return { kind: 'done', cmd: { type: 'YY' } }
  }

  if (/^p$/.test(buf)) return { kind: 'done', cmd: { type: 'P' } }

  if (buf === 'gg') return { kind: 'done', cmd: { type: 'JUMP_HOME' } }
  if (buf === 'G') return { kind: 'done', cmd: { type: 'JUMP_END' } }

  if (buf === 'u') return { kind: 'done', cmd: { type: 'UNDO' } }

  const zM = buf.match(/^z([hjkl])$/)
  if (zM) return { kind: 'done', cmd: { type: 'ARROW', dir: zM[1] as Dir } }

  if (buf === 'i' || buf === 'a') {
    return { kind: 'done', cmd: { type: 'INSERT' } }
  }

  if (buf === '/') return { kind: 'done', cmd: { type: 'SEARCH_MODE' } }
  if (buf === ':') return { kind: 'done', cmd: { type: 'CMD_MODE' } }

  if (buf === '?') return { kind: 'done', cmd: { type: 'HELP' } }

  if (buf === 'n') return { kind: 'done', cmd: { type: 'SEARCH_NEXT', dir: 1 } }
  if (buf === 'N') return { kind: 'done', cmd: { type: 'SEARCH_NEXT', dir: -1 } }

  const prefixOk =
    /^[1-9]\d*$/.test(buf) ||
    /^([1-9]\d*)?d$/.test(buf) ||
    /^([1-9]\d*)?y$/.test(buf) ||
    buf === 'g' ||
    buf === 'z'

  return prefixOk ? { kind: 'pending' } : { kind: 'reject' }
}
