'use strict';

const fs = require('fs');
const path = require('path');
const { marked, Renderer } = require('marked');

// GitHub 風スラッグ: 記号(絵文字・約物)を落とし、空白を - に。
// **ハイフン `-` は保持**(GitHub と同じ: 既存の `-` は残し、空白だけを `-` 化)。
// 同名見出しは -1, -2 ... を付与(GitHub と同じ重複規則)。
function slug(text) {
  return String(text)
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/gu, '')
    // 文字 / 数字 / 空白 / ハイフン以外(約物・記号)を除去。CJK は \p{L} に含む。
    // 中黒 `・`(U+30FB)は CJK 見出しで区切りに多用されるため保持する。
    .replace(/[^\p{L}\p{N}\s・-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function makeSlugger() {
  const seen = new Map();
  return (text) => {
    const base = slug(text);
    const n = seen.get(base) || 0;
    seen.set(base, n + 1);
    return n ? `${base}-${n}` : base;
  };
}

const renderer = new Renderer();
let slugger = makeSlugger();
// 生成した全アンカー id を収集(broken リンク検証用)。
const anchorsByPage = {};
let currentPageOut = null;
renderer.heading = function ({ tokens, depth }) {
  const text = this.parser.parseInline(tokens);
  const id = slugger(text);
  if (currentPageOut) {
    (anchorsByPage[currentPageOut] = anchorsByPage[currentPageOut] || new Set()).add(id);
  }
  return `<h${depth} id="${id}">${text}</h${depth}>\n`;
};
marked.use({ renderer });

const DOCS = __dirname;
const SITE = path.join(DOCS, 'site');
const SRC_SHOTS = path.join(DOCS, 'assets', 'screenshots');

const PAGES = [
  { md: 'index.md', out: 'index.html', title: 'SSOT 入口' },
  { md: '01-requirements.md', out: '01-requirements.html', title: '01 要件定義' },
  { md: '03-functional-spec.md', out: '03-functional-spec.html', title: '03 機能仕様書' },
  { md: '02-screen-design.md', out: '02-screen-design.html', title: '02 画面デザイン' },
  { md: '04-implementation-plan.md', out: '04-implementation-plan.html', title: '04 実装計画' },
];

const TOKENS = {
  bg0: '#1a1b1a', bg1: '#1f2120', bg2: '#282a28', bg3: '#32352f',
  line: '#2c2e2b', fg0: '#e8e1c5', fg1: '#c4bb91', fg2: '#847d62',
  fg3: '#4f4d3f', green: '#a9b665', yellow: '#d8a657', orange: '#e78a4e',
  red: '#ea6962', blue: '#7daea3', aqua: '#89b482', purple: '#d3869b',
};

const CSS = `:root{
${Object.entries(TOKENS).map(([k, v]) => `  --${k}:${v};`).join('\n')}
  --mono: ui-monospace,'JetBrains Mono','SF Mono',Menlo,Consolas,'Liberation Mono',monospace;
}
*{box-sizing:border-box;}
html,body{margin:0;padding:0;background:var(--bg0);color:var(--fg0);
  font-family:var(--mono);-webkit-font-smoothing:antialiased;}
.layout{display:grid;grid-template-columns:248px 1fr;min-height:100vh;}
nav{background:var(--bg1);border-right:1px solid #000;padding:20px 16px;
  position:sticky;top:0;align-self:start;height:100vh;overflow-y:auto;}
nav .brand{color:var(--fg0);font-weight:700;font-size:14px;letter-spacing:.5px;
  padding-bottom:6px;}
nav .sub{color:var(--fg3);font-size:10px;letter-spacing:1px;text-transform:uppercase;
  margin:14px 0 6px;}
nav .ro{color:var(--fg3);font-size:10px;line-height:1.5;margin:0 0 8px;}
nav a{display:block;color:var(--fg1);text-decoration:none;font-size:13px;
  padding:6px 10px;border-radius:4px;margin:2px 0;}
nav a:hover{background:var(--bg2);color:var(--fg0);}
nav a.active{background:var(--bg2);color:var(--fg0);
  box-shadow:inset 2px 0 0 var(--green);}
main{padding:40px 56px;display:flex;justify-content:center;}
article{max-width:840px;width:100%;line-height:1.75;font-size:14.5px;color:var(--fg0);}
article h1{color:var(--fg0);font-size:26px;border-bottom:1px solid var(--line);
  padding-bottom:12px;letter-spacing:.5px;}
article h2{color:var(--yellow);font-size:20px;margin-top:36px;
  border-bottom:1px solid var(--line);padding-bottom:6px;letter-spacing:1px;}
article h3{color:var(--fg0);font-size:16px;margin-top:28px;letter-spacing:.5px;}
article a{color:var(--green);text-decoration:none;}
article a:hover{text-decoration:underline;}
article p,article li{color:var(--fg0);}
article blockquote{border-left:3px solid var(--orange);margin:16px 0;
  padding:4px 16px;background:var(--bg1);color:var(--fg1);border-radius:0 4px 4px 0;}
article code{background:var(--bg2);color:var(--aqua);padding:2px 6px;
  border-radius:3px;font-size:.92em;}
article pre{background:var(--bg0);border:1px solid var(--line);border-radius:4px;
  padding:14px 16px;overflow:auto;line-height:1.6;}
article pre code{background:none;color:var(--fg0);padding:0;}
article table{border-collapse:collapse;width:100%;margin:18px 0;font-size:13px;}
article th,article td{border:1px solid var(--line);padding:7px 11px;text-align:left;}
article th{background:var(--bg2);color:var(--fg0);}
article td{color:var(--fg1);}
article img{max-width:100%;border:1px solid var(--line);border-radius:6px;
  margin:10px 0;box-shadow:0 8px 24px rgba(0,0,0,.4);}
article hr{border:none;border-top:1px solid var(--line);margin:32px 0;}
article kbd{font-family:var(--mono);background:rgba(255,255,255,.04);
  padding:1px 5px;border-radius:3px;border:1px solid var(--line);font-size:.9em;}
.pager{display:flex;justify-content:space-between;margin-top:48px;
  border-top:1px solid var(--line);padding-top:18px;font-size:13px;}
::-webkit-scrollbar{width:9px;height:9px;}
::-webkit-scrollbar-thumb{background:var(--bg3);border-radius:4px;}
::-webkit-scrollbar-thumb:hover{background:var(--fg3);}`;

function rewriteLinks(html) {
  return html.replace(/href="([^"]+\.md)(#[^"]*)?"/g, (m, file, hash) => {
    const page = PAGES.find((p) => p.md === file);
    return page ? `href="${page.out}${hash || ''}"` : m;
  });
}

function nav(activeOut) {
  const link = (p) =>
    `<a class="${p.out === activeOut ? 'active' : ''}" href="${p.out}">${p.title}</a>`;
  return `<nav>
  <div class="brand">Slate</div>
  <div class="sub">SSOT Docs</div>
  <div class="ro">閲読推奨順(02 は 03 の後)</div>
  ${PAGES.map(link).join('\n  ')}
</nav>`;
}

function pager(idx) {
  const prev = PAGES[idx - 1];
  const next = PAGES[idx + 1];
  return `<div class="pager">
  <span>${prev ? `<a href="${prev.out}">← ${prev.title}</a>` : ''}</span>
  <span>${next ? `<a href="${next.out}">${next.title} →</a>` : ''}</span>
</div>`;
}

// ── Markdown 内リンクとアンカーを収集(broken 検証用) ──
const linksByPage = {};
function collectLinks(out, md) {
  const set = (linksByPage[out] = linksByPage[out] || []);
  const re = /\]\(([^)\s]+?)(#[^)\s]*)?\)/g;
  let m;
  while ((m = re.exec(md))) {
    const file = m[1];
    const hash = m[2] ? decodeURIComponent(m[2].slice(1)) : null;
    if (!hash) continue;
    let targetOut = out;
    if (file && file !== '') {
      const pg = PAGES.find((p) => p.md === file);
      if (!pg) continue; // 非 .md 外部リンク等は対象外
      targetOut = pg.out;
    }
    set.push({ targetOut, hash, raw: `${file || ''}#${hash}` });
  }
}

function page(p, idx) {
  const md = fs.readFileSync(path.join(DOCS, p.md), 'utf8');
  slugger = makeSlugger();
  currentPageOut = p.out;
  collectLinks(p.out, md);
  const body = rewriteLinks(marked.parse(md));
  currentPageOut = null;
  return `<!doctype html>
<html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Slate — ${p.title}</title>
<link rel="stylesheet" href="style.css"></head>
<body><div class="layout">
${nav(p.out)}
<main><article>
${body}
${pager(idx)}
</article></main>
</div></body></html>`;
}

fs.rmSync(SITE, { recursive: true, force: true });
fs.mkdirSync(path.join(SITE, 'assets', 'screenshots'), { recursive: true });
for (const f of fs.readdirSync(SRC_SHOTS)) {
  fs.copyFileSync(path.join(SRC_SHOTS, f), path.join(SITE, 'assets', 'screenshots', f));
}
fs.writeFileSync(path.join(SITE, 'style.css'), CSS);
PAGES.forEach((p, i) => fs.writeFileSync(path.join(SITE, p.out), page(p, i)));

// ── アンカー broken 検証 ──
let broken = 0;
for (const [out, links] of Object.entries(linksByPage)) {
  for (const l of links) {
    const have = anchorsByPage[l.targetOut];
    if (!have || !have.has(l.hash)) {
      broken += 1;
      console.error(`BROKEN: ${out} -> ${l.targetOut}#${l.hash}  (raw: ${l.raw})`);
    }
  }
}

console.log(`built ${PAGES.length} pages → ${path.join(SITE, 'index.html')}`);
console.log(`anchor check: broken:${broken}`);
if (broken > 0) process.exitCode = 1;
