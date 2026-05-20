# Handoff: shogi-notes — Vim-style 9×9 Note Board

## Overview

A keyboard-only "thinking board" for fast information organization during meetings or solo brainstorming. The user navigates a 9×9 grid using shogi (Japanese chess) coordinate notation and Vim-style commands, placing **sticky notes** and **4-directional arrows** between cells, then exports the result as a **Mermaid flowchart** that can be pasted into any Markdown document.

Core use cases:
- Fast information capture during meetings (keyboard-only, no mouse needed)
- Personal thought organization with multiple **layers** (one board per topic, switched via `Tab`)
- Instant share-ability via Mermaid → Markdown

## Screenshots

Reference renders of the prototype are in `screenshots/`. Each one is at the full window size (1280×780) so dev can lift exact pixel values from them.

| File | State |
|---|---|
| `01-empty.png`        | Empty board, cursor at 5五, NORMAL mode |
| `02-populated.png`    | Sample decision-tree: 5 stickies, 4 arrows, cursor on a sticky |
| `03-focus-edit.png`   | INSERT mode — focus editor open over dimmed board |
| `04-help.png`         | Help overlay (`?` or `:help`) |
| `05-export.png`       | Mermaid export overlay (`:export`) with source + preview |
| `06-zoom-out.png`     | Zoomed out to 70% for an overview of a denser board |


---

## About the Design Files

The files in this bundle are **design references created as an HTML prototype** — they show the intended look and behavior, **not production code to copy directly**. The React + Babel + inline JSX setup is for prototyping; the target implementation should use the codebase's standard stack (React + Vite/Next.js, SwiftUI for native Mac, Tauri, Electron, etc.).

The task is to **recreate the look, feel, and keyboard interactions** in your chosen environment, using its established patterns and libraries. If no codebase exists yet, evaluate options — **Tauri** or **Electron** are good fits for a real Mac desktop app since the rendering is web-tech-friendly; **SwiftUI** is appropriate for a fully-native Mac app; a plain web app is sufficient if browser-only is acceptable.

---

## Fidelity

**High-fidelity.** Colors, typography, spacing, and all keyboard interactions are final. Recreate pixel-faithfully. The Gruvbox-inspired palette and JetBrains Mono / SF Mono stack are part of the identity — do not substitute without a reason.

---

## Target Platform Notes

- **Mac desktop app preferred** (per user's original brief). Recommended path: **Tauri** (small bundle, native Rust core, web frontend) or **Electron** if you need richer Node integration.
- **Keyboard-only by design** — the app must work without the user ever touching the trackpad.
- **Window chrome**: the prototype draws faux macOS traffic lights as part of the design. In a real Mac app, use the native window chrome (`titleBarStyle: "hiddenInset"` in Electron / `.windowStyle(.titleBar)` in SwiftUI) — but keep the dark titlebar tinting that matches the panel color.
- **No mouse interactions are required** for full functionality; mouse is purely a fallback (clicking a layer in the side panel switches to it).

---

## Screens / Views

Single-window application. The window is divided into 4 regions:

```
┌──────────────────────────────────────────────────────────┐
│  ●●●   shogi-notes · main · 5五                          │  ← titlebar 32px
├──────────┬─────────────────────────────────┬─────────────┤
│  Layers  │                                 │  Minimap    │
│          │           9 × 9 Board           │             │
│  [main]  │      ┌─────────────────┐        │  Cheat      │
│  ...     │      │                 │        │  sheet      │
│          │      │     grid        │        │             │
│  200px   │      │                 │        │   240px     │
│          │      └─────────────────┘        │             │
│          │                                 │             │
│          ├─────────────────────────────────┤             │
│          │  :command / hint bar  28px      │             │
├──────────┴─────────────────────────────────┴─────────────┤
│  – NORMAL –  位置 5五  layer main           pending  …    │  ← status 24px
└──────────────────────────────────────────────────────────┘
```

Full window: `1280 × 780px` (resizable in production; the prototype is fixed for visual fidelity).

### 1. Titlebar (32px tall)

- Background: linear-gradient `#2b2c2a → #232422`
- Border-bottom: `1px solid #000`
- **Traffic lights** at left: red `#ff6157`, yellow `#ffbd2e`, green `#28c93f`. 12px circles, 8px gap, inset `0 0 0 0.5px rgba(0,0,0,0.25)`.
- **Centered title**: `shogi-notes · {layer name} · {cursor coord like 5五}`
  - "shogi-notes" in `--fg0` bold, separators in `--fg3`, layer name in `--fg2`, coord in `--green`.
  - Font: 12px, 0.5px letter-spacing.

### 2. Left panel — Layers (200px wide)

- Background: `--bg1` (`#1f2120`)
- Right border: `1px solid #000`
- **Header**: `LAYERS` in `--fg2` 10px, 1.5px letter-spacing, uppercase, with a 6px green dot prefix. 10px top / 8px bottom padding. Bottom border `1px solid --line`.
- **Layer list**: one row per layer.
  - Each row: 6px×10px padding, 1px y-margin, 4px border-radius.
  - Columns left→right: numeric index (`--fg3` 10px, 14px wide), layer name (`--fg1` 12px, ellipsised), counts `{cellCount}·{arrowCount}` (`--fg3` 10px).
  - **Active layer**: background `--bg2`, name color `--fg0`, **2px green inset left border** (`box-shadow: inset 2px 0 0 var(--green)`), index recoloured `--green`.
- **Footer** (bottom of panel): static hint text in `--fg3` 10px:
  - `Tab / ⇧Tab cycle`
  - `:layer add` name
  - `:layer del`
  - `:layer rename` name
  - `kbd` styling: color `--fg1`, 1px×5px padding, `--line` border, 3px radius.

### 3. Center — Board (flex 1)

The grid is centered in its area with 24px padding. **Cell size: 70×70px** (constant). Total board: 630×630px plus labels.

**Layout** (CSS grid, `grid-template-columns: auto auto`):

| | col 1 | col 2 |
|---|---|---|
| row 1 | column labels (筋) | — |
| row 2 | **9×9 board** | row labels (段) |

- **Column labels** (top, above board): nine numbers `9 8 7 6 5 4 3 2 1` left→right. Each in a 70px-wide centered span. 11px `--fg2`. The label for the current cursor column is rendered in `--green` bold.
- **Row labels** (right side of board, per shogi convention): nine kanji `一 二 三 四 五 六 七 八 九` top→bottom. 70px tall, left-aligned with 6px left padding. Current cursor row in `--green` bold.

**Board**:
- Background `--bg1`, outline `1px solid --line`.
- Each cell: 0.5px `--line` border, 4px padding, `overflow: hidden`, `position: relative`.
- **Coordinate label** in each cell (top-left, 2px×4px offset): 8.5px `--fg3` 500-weight, 0.5px letter-spacing, showing the shogi coord like `5五`.
- **Cursor cell**:
  - Background `rgba(169,182,101,0.10)` (translucent green)
  - Outline `1.5px solid --green` inset
  - `z-index: 4`
- **Search-matched cell**: background `rgba(216,166,87,0.08)`, outline `1px solid --yellow`.
- **Current search match**: background `rgba(216,166,87,0.20)`, outline `1.5px solid --yellow`.

**Sticky note** (rendered inside a cell when text exists):
- Absolute-positioned, 6px inset all sides
- Background `--bg2`, 2px left border in `--aqua`, 2px border-radius
- 4px/6px/4px/8px padding (T/R/B/L)
- 10.5px font, 1.35 line-height, `--fg0` color
- `white-space: pre-wrap`, `word-break: break-word`, `overflow: hidden`
- Subtle shadow `0 1px 0 rgba(0,0,0,0.4)`
- When the cursor is on this cell, add `box-shadow: 0 0 0 1px rgba(169,182,101,0.4)`.

**Sticky in INSERT mode** (textarea):
- Same dimensions as sticky note
- 2px left border in `--orange` (`#e78a4e`)
- Full outline `0 0 0 1px var(--orange)`
- Auto-focus on entry, caret at end of existing text
- Esc commits + returns to NORMAL; ⌘/Ctrl+Enter also commits

**Arrows** (SVG overlay, absolute, covering whole board, `pointer-events: none`, `z-index: 3`):
- Each arrow connects current cell center to neighbour cell center
- `stroke: #e78a4e` (orange), `stroke-width: 2.5`, `stroke-linecap: round`
- Markered arrowhead: triangle `M 0 0 L 10 5 L 0 10 z`, fill `#e78a4e`
- Inset 6px from origin, length `CELL_PX - 12 = 58px`, so the arrowhead sits cleanly on the edge of the destination cell.

### 4. Command/hint bar (28px, under board)

- Background `--bg1`, top border `1px solid --line`. Padding `0 14px`.
- **In NORMAL mode**: shows pending buffer as `… {keys}` in `--fg3` 11px. Empty when no pending input.
- **In COMMAND/SEARCH mode**: shows prefix (`:` yellow, or `/` yellow) followed by an inline `<input>` styled as transparent text. The input must be auto-focused.

### 5. Right panel — Minimap + Cheatsheet (240px wide)

- Background `--bg1`, left border `1px solid #000`.

**Minimap** (top section, 12px×14px padding, bottom border `1px solid --line`):
- Header `MINIMAP` matching layer panel header style.
- A 9×9 mini grid with `aspect-ratio: 1`, `background: --bg2`, outline `1px solid --line`.
- Each mini-cell: 0.5px `#1c1d1c` right/bottom borders.
- Cells with stickies: `background: --aqua, opacity: 0.65`.
- Cursor cell: `background: --green, opacity: 1, box-shadow: 0 0 0 1px --green, z-index: 2`.
- **Arrows overlay**: SVG `viewBox="0 0 9 9"`, lines `stroke="rgba(231,138,78,0.85)", stroke-width="0.08"`. No markers (dots/lines are enough at this scale).

**Cheatsheet** (rest of right panel, `flex: 1`, 12px×14px padding, 10.5px font):
Four groups stacked vertically. Each group:
- Group header: `--fg3` 9.5px, 1.5px letter-spacing, uppercase, 4px bottom margin.
- Each row: `display: flex; justify-content: space-between`. Key in `--green` 600-weight, description in `--fg2` right-aligned.

Groups + entries:
- **Move**: `h j k l` ← ↓ ↑ → · `3j` repeat · `5五 (55)` jump · `gg / G` home/end
- **Edit**: `i` sticky · `z + hjkl` arrow · `x · dd` delete · `yy · p` yank/paste · `u · ⌃r` undo/redo
- **Find**: `/text` search · `n · N` next/prev
- **Cmd**: `:export` mermaid · `:layer …` manage · `?` full help

### 6. Status bar (24px, full-width, bottom)

- Background `--bg2`, top border `1px solid #000`. 11px monospace.
- Left→right segments:
  - **Mode pill**: 700-weight, 1px letter-spacing, 14px x-padding.
    - NORMAL → background `--green`, text `#1a1b1a`, label `–– NORMAL ––`
    - INSERT → background `--orange`, label `–– INSERT ––`
    - COMMAND → background `--yellow`, label `–– COMMAND –`
    - SEARCH → background `--yellow`, label `–– SEARCH ––`
  - **Coord**: `位置` in `--fg3`, suji (筋 number) in `--blue`, dan (段 kanji) in `--purple`. e.g. `位置 5五`.
  - **Layer**: `layer` in `--fg3`, name in `--fg1`.
  - **Spacer** (flex 1).
  - **Message** (transient, `--fg2`): action feedback like "pasted", "no match: foo".
  - **Count** (`--aqua`): `×3` when a count is pending.
  - **Pending** (`--yellow` 600-weight, min 30px right-aligned): the raw pending key buffer like `5d`.

### 7. Help overlay (`?` or `:help`)

- Full-window dark backdrop `rgba(0,0,0,0.55)`, centered modal.
- Modal: 920px wide, `--bg1` background, `--line` border, 6px radius, big shadow.
- Header bar: `HELP` (`--fg0` 700) · subtitle "shogi-notes — Vim 9×9 board" (`--fg2`) · close hint right (`? / Esc`).
- Body: 18×24px padding, 3-column CSS grid `repeat(3, minmax(220px, 1fr))` 24px×36px gap. Each group:
  - Header: `--yellow`, 10.5px, 2px letter-spacing, uppercase, 8px bottom margin + 4px bottom padding + `1px solid --line` underline.
  - Each row: `display: flex; justify-content: space-between`. Key (`--green` 600), description (`--fg1` right-aligned). 2px y-padding.
- Groups: **Movement** · **Stickies** · **Arrows** · **Search** · **Layers** · **Commands**.
- Click backdrop or press `?` / `Esc` to close.

### 8. Export overlay (`:export` / `:mermaid` / `:e`)

- Same backdrop + modal chrome as help.
- Header: `EXPORT` · "flowchart TD — layer: {name}" · right side has either `⌘C copy · Esc close` or `✓ copied` (after a global ⌘C/Ctrl-C copies the source).
- Body: 920×520 two-column grid.
  - **Left column**: label "MERMAID SOURCE", `<textarea readOnly>` with the generated source. Font 11.5px monospace, `--bg0` background, `--line` border. Selectable (auto-select on focus).
  - **Right column**: label "PREVIEW".
    - Empty state: `(empty layer — add stickies with i)` in `--fg3`.
    - For each sticky: a "prev-node" pill (`--bg2` bg, 2px left border `--aqua`, 3px×8px padding) showing the coord in `--fg3` then the sticky's first line, ellipsised with `…` if multi-line.
    - For each arrow: `↳ {fromCoord} → {toCoord}` with the arrow glyph in `--orange`, rest in `--fg2`.
- Footer: paste-into-markdown hint in `--fg3` 10px.

---

## Interactions & Behavior

### Modes

The app is a state machine of 4 modes. Mode is shown in the status bar and changes how keys are dispatched.

| Mode | Entered by | Exited by | Behavior |
|---|---|---|---|
| `NORMAL` | startup; Esc from anything | — | Keys drive cursor + commands via the buffer matcher |
| `INSERT` | `i`, `a`, `Enter` on a cell | `Esc` (commit), ⌘/Ctrl+Enter (commit) | **Focus editor** — a centered floating editor opens over the board for comfortable typing |
| `COMMAND` | `:` | `Enter` (run), `Esc` (cancel) | Command bar receives input |
| `SEARCH` | `/` | `Enter` (run), `Esc` (cancel) | Search bar receives input |

#### Focus editor (INSERT mode)

Because cells are small (70×70px at default zoom — hard to type in), entering INSERT mode opens a **dedicated focus editor** centered over the board. The board behind dims with a semi-transparent overlay and slight blur. The editor:

- Width: `min(560px, 86%)` of the center pane.
- Header: large coord (「5四」 in `--orange` 20px), `– INSERT –` label, right-aligned `『Esc』 to save`.
- Textarea: `min-height: 160px`, `max-height: 320px`, 15px monospace, 1.55 line-height. Comfortable typing target.
- Footer hints: `Esc save` / `⌘/⌃ → save` / `Enter newline`.
- Auto-focuses on open; caret at end of existing text.
- Click outside the editor pane (on the dimmed backdrop) also commits and exits.

This pattern is the answer to "typing into 70px cells is uncomfortable" — the user always sees the overview, but editing is full-size.

### Zoom (overview mode)

The whole board can be scaled to suit context:

| Key | Action |
|---|---|
| `+` | Zoom in 1 step (max 160%) |
| `-` | Zoom out 1 step (min 60%) |
| `=` | Reset to 100% |

Zoom step is 0.15. Constants in `app.jsx`: `BASE_CELL_PX = 70`, `ZOOM_MIN = 0.6`, `ZOOM_MAX = 1.6`, `ZOOM_STEP = 0.15`. Actual cell pixel size = `BASE_CELL_PX * zoom` (rounded). Zoom % is shown in the status bar. The center pane uses `overflow: auto` with `align-items: safe center` so the board scrolls cleanly when zoomed past the viewport.

Rationale: at 60–70% the user gets a true overview of a dense board (good for end-of-meeting review or grokking a layer); at 130–160% the cells are big enough to read sticky text without entering INSERT mode (good for projector / demo / pair work). Persist last zoom across sessions in production.

### Key buffer matcher (NORMAL mode)

In NORMAL mode, every printable keystroke is appended to a buffer. After each append, the buffer is matched against the command grammar:
- **Match → done**: execute the command, clear buffer.
- **No match but valid prefix → pending**: hold the buffer for the next key.
- **No match and not a prefix → reject**: clear buffer, retry the current key alone as a fresh buffer.

Commands (regex-style, NORMAL mode):

| Pattern | Action |
|---|---|
| `^[1-9][1-9]$` | Jump to 筋N段M (e.g. `55` → 5五). Resolves *before* `Nj` because both digits are present. |
| `^([1-9]\d*)?[hjkl]$` | Move cursor count× in direction (count default 1) |
| `^([1-9]\d*)?x$` | Delete sticky text only |
| `^([1-9]\d*)?dd$` | Delete sticky AND all arrows originating at the current cell |
| `^([1-9]\d*)?yy$` | Yank current sticky text into clipboard |
| `^p$` | Paste clipboard into current cell (overwrites) |
| `^gg$` | Jump to 9一 (top-left) |
| `^G$` | Jump to 1九 (bottom-right) |
| `^u$` | Undo |
| `^z[hjkl]$` | Toggle arrow from current cell in that direction (re-press to remove) |
| `^[ia]$` | Enter INSERT mode |
| `^/$` | Enter SEARCH mode |
| `^:$` | Enter COMMAND mode |
| `^\?$` | Open help overlay |
| `^n$` / `^N$` | Search next / previous |

Valid pending prefixes:
- `^[1-9]\d*$` (count digits)
- `^([1-9]\d*)?[dy]$` (waiting for second `d` or `y`)
- `^g$` (waiting for second `g`)
- `^z$` (waiting for arrow direction)

### System shortcuts (outside the buffer)

| Key | Action |
|---|---|
| `Tab` | Next layer |
| `Shift+Tab` | Previous layer |
| `+` / `-` / `=` | Zoom in / out / reset |
| `Ctrl/Cmd + R` | Redo |
| `Ctrl + C` | Clear pending buffer (also closes overlays per below) |
| `ArrowLeft/Down/Up/Right` | Same as `h/j/k/l` (fallback for non-Vim users) |
| `Enter` on a cell | Same as `i` |
| `Esc` (in NORMAL with pending) | Clear pending buffer |

### Coordinate system

- **Internal grid**: `col 0..8` left→right, `row 0..8` top→bottom.
- **Shogi**: 筋 (file) `1..9` numbered right→left → `筋 = 9 - col`. 段 (rank) `一..九` numbered top→bottom → `段 = row + 1`.
- Kanji digits array: `['一','二','三','四','五','六','七','八','九']`.

### Arrow data model

Arrows are stored per-layer as `{ fromCol, fromRow, dir }` where `dir` is one of `'h' | 'j' | 'k' | 'l'`. The destination is implicit:
- `h` → `(fromCol-1, fromRow)`
- `l` → `(fromCol+1, fromRow)`
- `j` → `(fromCol,   fromRow+1)`
- `k` → `(fromCol,   fromRow-1)`

Arrows that would point outside the board are rejected with the "out of bounds" message. Re-pressing `z{dir}` on a cell removes that exact arrow (toggle).

### Layers

- Each layer is `{ id, name, cells: { [key]: { text } }, arrows: [...] }`.
- Cell key format: `"col,row"` (0-indexed).
- Layer 0 is `main` by default.
- `:layer add [name]` — creates a fresh layer and switches to it. Auto-name: `layer-{n+1}`.
- `:layer rename <name>` — renames current layer.
- `:layer del` — deletes current layer; rejected if only one remains.

### Search

- `/{query}` searches all sticky text in the **current layer**, case-insensitive substring match.
- Cursor jumps to the first match, all matches are highlighted yellow.
- `n` / `N` step forward / backward through matches.
- `Esc` while typing the query cancels.
- Pressing `/` again resets and starts a new search.

### Command line

Recognized commands:
- `:export` / `:mermaid` / `:e` — open export overlay
- `:help` / `:h` — open help overlay
- `:clear` — empty current layer (still undoable)
- `:layer add | rename | del` (with arg where needed)
- `:55`, `:77` etc. — alternative jump syntax (digits without prefix also works)
- `:q`, `:w`, `:wq` — no-ops with friendly message ("changes are kept automatically")

Unknown commands → `E: unknown command 'foo'` in the status bar.

### Undo / redo

- Every mutation snapshots the whole `layers` array (deep clone) onto an undo stack before applying.
- `u` pops a snapshot from undo, pushes current state to redo, applies the snapshot.
- `Ctrl/Cmd + R` is the reverse.
- Max history depth: 60 (oldest dropped when exceeded). Tune for production — could be much larger.

### Mermaid export format

Output is a single string:

```
flowchart TD
    n51["text content"]
    n55["multi-line<br/>note"]
    n51 --> n55
```

- Node ID format: `n{suji}{dan}` using 1-9 for both axes (e.g. `n55` = 5五).
- Node label: sticky text if present, else the coord like `"5五"`.
- Quotes in labels are escaped as `#quot;` (mermaid-compatible).
- Newlines become `<br/>`.
- Nodes are sorted top-to-bottom, left-to-right for stable diffs.
- Direction is hard-coded `TD`. A future tweak could let the user choose `LR` via `:export LR`.

---

## State Management

A single top-level state object containing:

```ts
{
  layers: Layer[],                    // see model below
  activeIdx: number,
  cursor: { col: number, row: number },
  mode: 'NORMAL' | 'INSERT' | 'COMMAND' | 'SEARCH',
  editBuffer: string,                 // textarea contents while in INSERT
  cmdValue: string,                   // command/search bar contents
  searchQuery: string,
  searchMatches: string[],            // cell keys, in board-order
  searchIdx: number,                  // index into searchMatches (-1 if none)
  undoStack: Layer[][],               // snapshots
  redoStack: Layer[][],
  clipboard: { text: string } | null,
  pendingBuf: string,                 // NORMAL-mode key buffer
  showHelp: boolean,
  showExport: boolean,
  zoom: number,                       // 0.6..1.6 (cell size = 70 * zoom)
  message: string,                    // ephemeral status-bar message
}

type Layer = {
  id: string,
  name: string,
  cells:  { [key: string]: { text: string } },  // key = "col,row"
  arrows: { fromCol: number, fromRow: number, dir: 'h'|'j'|'k'|'l' }[],
}
```

### Persistence (next step — not in the prototype)

The prototype is in-memory only. Production should persist the entire `{ layers, activeIdx }` to disk:
- **Web**: `localStorage` keyed by document name.
- **Tauri / Electron**: a JSON file in the app data dir. Auto-save on every mutation (debounced ~300ms).
- **Multi-document**: each board is a `.shogi-notes.json` (or `.md` with embedded JSON frontmatter) the user opens.

### Direct Mermaid file export (next step)

Add `:export file` or `:write` that writes the current layer (or all layers concatenated as multiple Mermaid code blocks) to a `.md` file. Each layer becomes:

````markdown
## {layer name}

```mermaid
flowchart TD
    ...
```
````

---

## Design Tokens

All tokens live in `:root` in `styles.css`. Carry them into the target codebase verbatim.

### Colors (Gruvbox-inspired)

```css
--bg0:   #1a1b1a;   /* deepest — window body */
--bg1:   #1f2120;   /* panels */
--bg2:   #282a28;   /* raised surfaces (stickies, mode pill) */
--bg3:   #32352f;   /* hover / bright grid */
--line:  #2c2e2b;   /* default grid line / borders */
--fg0:   #e8e1c5;   /* primary text */
--fg1:   #c4bb91;   /* secondary text */
--fg2:   #847d62;   /* dim labels */
--fg3:   #4f4d3f;   /* very dim */

--green:  #a9b665;  /* NORMAL mode, cursor */
--yellow: #d8a657;  /* COMMAND / SEARCH, pending */
--orange: #e78a4e;  /* INSERT, arrows */
--red:    #ea6962;
--blue:   #7daea3;
--aqua:   #89b482;  /* sticky accent, minimap occupied */
--purple: #d3869b;
```

### Typography

```css
--mono: ui-monospace, 'JetBrains Mono', 'SF Mono', Menlo,
        Consolas, 'Liberation Mono', monospace;
```

Sizes used: 8.5px (cell coord), 9.5px (cheats h), 10px (panel h, kbd hints), 10.5px (sticky, cheats body), 11px (col/row labels, status), 11.5px (export source), 12px (titlebar, layer name, cmdbar input), 15px (none — all UI is small).

Weights: 400 default, 500 (cell coord), 600 (cheat keys), 700 (mode pill, active state).

### Spacing scale

The prototype uses ad-hoc values, but they cluster around:

```
2 · 4 · 6 · 8 · 10 · 12 · 14 · 16 · 18 · 24 · 32 px
```

Use these as your scale.

### Border radius

```
2px  → sticky note
3px  → kbd hints
4px  → layer row, command bar source
6px  → modal corners
12px → window outer
50%  → traffic lights, panel-header dot
```

### Shadows

```
window outer:   0 0 0 1px rgba(255,255,255,0.06),
                0 30px 80px rgba(0,0,0,0.6),
                0 8px 24px rgba(0,0,0,0.4);
sticky:         0 1px 0 rgba(0,0,0,0.4);
modal:          0 12px 48px rgba(0,0,0,0.6);
```

### Cell size

`CELL_PX = 70`. The arrow inset/reach constants in `components.jsx` (`inset = 6`, `reach = CELL_PX - 12`) depend on this.

---

## Assets

No external image assets. SVGs are inline. Fonts are system / Google-Fonts-installed (`JetBrains Mono`); fall back to `SF Mono` / `Menlo` which ship with macOS.

---

## Files in this bundle

| File | Purpose |
|---|---|
| `shogi-notes.html` | HTML scaffold; loads React, Babel, then the four JSX/CSS files in order |
| `styles.css` | All visual styling and tokens |
| `helpers.jsx` | Coordinate conversion, Mermaid export, layer cloning |
| `key-engine.jsx` | Pure function `matchBuffer(buf)` — the Vim key matcher |
| `components.jsx` | All presentational React components |
| `app.jsx` | Top-level `App` — state, key dispatcher, mutation primitives |
| `screenshots/*.png` | Reference renders (see Screenshots section) |

## Dev / screenshot hooks (in the prototype)

The prototype exposes the following globals on `window` for testing & screenshots. **Remove or guard behind a dev flag in production:**

| Hook | Purpose |
|---|---|
| `__demoLoad(cells, arrows)` | Replace the active layer's cells & arrows |
| `__setCursor(col, row)`     | Move the cursor (0-indexed) |
| `__setMode(mode)`           | Force a mode |
| `__setEditBuffer(text)`     | Pre-fill the focus editor |
| `__setZoom(z)`              | Set zoom factor (0.6–1.6) |
| `__setShowHelp(b)`          | Toggle help overlay |
| `__setShowExport(b)`        | Toggle export overlay |
| `__resetAll()`              | Reset everything to defaults |

Open `shogi-notes.html` in a browser to see the design.
