// key-engine.jsx — Vim-style key buffer matcher
/* global window */

// Match modes:
//   { kind: 'done',    cmd: {...} }   command complete → execute
//   { kind: 'pending' }                buffer is a valid prefix → keep waiting
//   { kind: 'reject' }                 nothing matches → reset & retry as fresh

// All NORMAL-mode commands the engine recognises.
function matchBuffer(buf) {
  if (!buf) return { kind: 'pending' };

  // Two-digit coordinate jump:  e.g.  "55" → 筋5段5
  if (/^[1-9][1-9]$/.test(buf)) {
    const suji = parseInt(buf[0], 10);   // 筋 (file)
    const dan  = parseInt(buf[1], 10);   // 段 (rank)
    return { kind: 'done', cmd: { type: 'JUMP', suji, dan } };
  }

  // Count + movement:  "3j", "5l", "j", etc.
  const moveM = buf.match(/^([1-9]\d*)?([hjkl])$/);
  if (moveM) {
    return { kind: 'done', cmd: {
      type: 'MOVE',
      count: moveM[1] ? parseInt(moveM[1], 10) : 1,
      dir:   moveM[2],
    } };
  }

  // x  (delete sticky)
  if (/^([1-9]\d*)?x$/.test(buf)) {
    return { kind: 'done', cmd: { type: 'X' } };
  }

  // dd (delete cell)
  if (/^([1-9]\d*)?dd$/.test(buf)) {
    return { kind: 'done', cmd: { type: 'DD' } };
  }

  // yy (yank)
  if (/^([1-9]\d*)?yy$/.test(buf)) {
    return { kind: 'done', cmd: { type: 'YY' } };
  }

  // p (paste)
  if (/^p$/.test(buf)) return { kind: 'done', cmd: { type: 'P' } };

  // gg / G — gg = top-left, G = bottom-right
  if (buf === 'gg') return { kind: 'done', cmd: { type: 'JUMP_HOME' } };
  if (buf === 'G')  return { kind: 'done', cmd: { type: 'JUMP_END'  } };

  // u — undo  (redo handled separately as Ctrl-r)
  if (buf === 'u')  return { kind: 'done', cmd: { type: 'UNDO' } };

  // z + direction — toggle arrow from current cell
  const zM = buf.match(/^z([hjkl])$/);
  if (zM) return { kind: 'done', cmd: { type: 'ARROW', dir: zM[1] } };

  // i / a — enter insert
  if (buf === 'i' || buf === 'a') {
    return { kind: 'done', cmd: { type: 'INSERT' } };
  }

  // / and : — switch line modes
  if (buf === '/') return { kind: 'done', cmd: { type: 'SEARCH_MODE' } };
  if (buf === ':') return { kind: 'done', cmd: { type: 'CMD_MODE' } };

  // ? — help overlay
  if (buf === '?') return { kind: 'done', cmd: { type: 'HELP' } };

  // n / N — search next/prev
  if (buf === 'n') return { kind: 'done', cmd: { type: 'SEARCH_NEXT', dir: 1 } };
  if (buf === 'N') return { kind: 'done', cmd: { type: 'SEARCH_NEXT', dir: -1 } };

  // Now check whether the buffer is a valid prefix of any of the above.
  // (cheap pattern — covers all current commands)
  const prefixOk =
    /^[1-9]\d*$/.test(buf)       ||   // count digits
    /^([1-9]\d*)?d$/.test(buf)   ||   // d (waiting for second d)
    /^([1-9]\d*)?y$/.test(buf)   ||   // y (waiting for second y)
    buf === 'g'                  ||   // g (waiting for gg)
    buf === 'z';                       // z (waiting for direction)

  return prefixOk ? { kind: 'pending' } : { kind: 'reject' };
}

window.matchBuffer = matchBuffer;
