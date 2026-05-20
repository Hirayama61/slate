// helpers.jsx — coord conversion, mermaid export, misc utilities
/* global window */

const KANJI_DIGITS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const ARABIC_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

// Internal grid:  col 0..8  goes LEFT→RIGHT on screen
//                 row 0..8  goes TOP→BOTTOM on screen
// Shogi notation: 筋 (file)  1..9 numbered RIGHT→LEFT  → 筋 = 9 - col
//                 段 (rank)  一..九 numbered TOP→BOTTOM → 段 = row + 1
const colToSuji = (col) => 9 - col;             // 1..9 (right-most = 1)
const rowToDan  = (row) => row + 1;             // 1..9 (top-most  = 一)
const sujiToCol = (suji) => 9 - suji;
const danToRow  = (dan)  => dan - 1;

const coordStr = (col, row) =>
  `${colToSuji(col)}${KANJI_DIGITS[row]}`;       // e.g. 5五

const coordKanji = (col, row) => ({
  suji: String(colToSuji(col)),
  dan : KANJI_DIGITS[row],
});

const cellKey = (col, row) => `${col},${row}`;
const parseKey = (k) => {
  const [c, r] = k.split(',').map(Number);
  return { col: c, row: r };
};

const inBounds = (col, row) => col >= 0 && col < 9 && row >= 0 && row < 9;

// hjkl direction → delta. h = left (col-1), l = right (col+1),
// j = down (row+1), k = up (row-1).
const DIR = {
  h: { dc: -1, dr:  0, arrow: '←' },
  l: { dc:  1, dr:  0, arrow: '→' },
  j: { dc:  0, dr:  1, arrow: '↓' },
  k: { dc:  0, dr: -1, arrow: '↑' },
};

// Generate a mermaid flowchart from a layer.
// Each cell with a sticky or touched by an arrow becomes a node.
function exportMermaid(layer, opts = { direction: 'TD' }) {
  const cells   = layer.cells   || {};
  const arrows  = layer.arrows  || [];
  const nodeSet = new Set();

  // Stickies → nodes
  Object.keys(cells).forEach((k) => nodeSet.add(k));

  // Arrows → ensure endpoints exist as nodes
  arrows.forEach((a) => {
    const fromK = cellKey(a.fromCol, a.fromRow);
    const toK   = cellKey(a.fromCol + DIR[a.dir].dc, a.fromRow + DIR[a.dir].dr);
    nodeSet.add(fromK);
    nodeSet.add(toK);
  });

  const lines = [];
  lines.push(`flowchart ${opts.direction || 'TD'}`);

  const nodeId = (key) => {
    const { col, row } = parseKey(key);
    return `n${colToSuji(col)}${rowToDan(row)}`;
  };

  // Sort nodes for stable output: top-to-bottom, right-to-left (筋1段一 first? meh)
  const nodes = [...nodeSet].sort((a, b) => {
    const A = parseKey(a), B = parseKey(b);
    return A.row - B.row || A.col - B.col;
  });

  nodes.forEach((k) => {
    const { col, row } = parseKey(k);
    const label = (cells[k] && cells[k].text) ? cells[k].text : coordStr(col, row);
    // Escape quotes; convert newlines to <br/> for mermaid
    const safe = label.replace(/"/g, '#quot;').replace(/\n/g, '<br/>');
    lines.push(`    ${nodeId(k)}["${safe}"]`);
  });

  arrows.forEach((a) => {
    const fromK = cellKey(a.fromCol, a.fromRow);
    const toK   = cellKey(a.fromCol + DIR[a.dir].dc, a.fromRow + DIR[a.dir].dr);
    lines.push(`    ${nodeId(fromK)} --> ${nodeId(toK)}`);
  });

  return lines.join('\n');
}

// Snapshot/restore helpers for undo stack
const cloneLayers = (layers) =>
  layers.map((L) => ({
    id: L.id,
    name: L.name,
    cells:  Object.fromEntries(Object.entries(L.cells || {}).map(([k, v]) => [k, { ...v }])),
    arrows: (L.arrows || []).map((a) => ({ ...a })),
  }));

Object.assign(window, {
  KANJI_DIGITS, ARABIC_DIGITS, DIR,
  colToSuji, rowToDan, sujiToCol, danToRow,
  coordStr, coordKanji, cellKey, parseKey, inBounds,
  exportMermaid, cloneLayers,
});
