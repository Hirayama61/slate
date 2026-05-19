export function CheatSheet() {
  return (
    <div className="cheats">
      <div className="grp">
        <div className="grp-h">Move</div>
        <div className="row">
          <span className="k">h j k l</span>
          <span className="d">← ↓ ↑ →</span>
        </div>
        <div className="row">
          <span className="k">3j</span>
          <span className="d">repeat</span>
        </div>
        <div className="row">
          <span className="k">5五 (55)</span>
          <span className="d">jump</span>
        </div>
        <div className="row">
          <span className="k">gg / G</span>
          <span className="d">home / end</span>
        </div>
      </div>
      <div className="grp">
        <div className="grp-h">Edit</div>
        <div className="row">
          <span className="k">i</span>
          <span className="d">sticky</span>
        </div>
        <div className="row">
          <span className="k">z + hjkl</span>
          <span className="d">arrow</span>
        </div>
        <div className="row">
          <span className="k">x · dd</span>
          <span className="d">delete</span>
        </div>
        <div className="row">
          <span className="k">yy · p</span>
          <span className="d">yank/paste</span>
        </div>
        <div className="row">
          <span className="k">u · ⌃r</span>
          <span className="d">undo/redo</span>
        </div>
      </div>
      <div className="grp">
        <div className="grp-h">Find</div>
        <div className="row">
          <span className="k">/text</span>
          <span className="d">search</span>
        </div>
        <div className="row">
          <span className="k">n · N</span>
          <span className="d">next / prev</span>
        </div>
      </div>
      <div className="grp">
        <div className="grp-h">Cmd</div>
        <div className="row">
          <span className="k">+ / -</span>
          <span className="d">zoom in/out</span>
        </div>
        <div className="row">
          <span className="k">=</span>
          <span className="d">zoom 100%</span>
        </div>
        <div className="row">
          <span className="k">:export</span>
          <span className="d">mermaid</span>
        </div>
        <div className="row">
          <span className="k">:layer …</span>
          <span className="d">manage</span>
        </div>
        <div className="row">
          <span className="k">?</span>
          <span className="d">full help</span>
        </div>
      </div>
    </div>
  )
}
