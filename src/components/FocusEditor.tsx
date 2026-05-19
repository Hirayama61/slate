import { useEffect, useRef } from 'react'

interface FocusEditorProps {
  coord: string
  value: string
  onChange: (v: string) => void
  onExit: (commit: boolean) => void
}

export function FocusEditor({
  coord,
  value,
  onChange,
  onExit,
}: FocusEditorProps) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (ref.current) {
      ref.current.focus()
      const len = ref.current.value.length
      ref.current.setSelectionRange(len, len)
    }
  }, [])
  return (
    <div className="focus-overlay" onClick={() => onExit(true)}>
      <div className="focus-editor" onClick={(e) => e.stopPropagation()}>
        <div className="head">
          <span className="coord">{coord}</span>
          <span className="label">– INSERT –</span>
          <span className="right">
            <kbd>Esc</kbd> to save
          </span>
        </div>
        <textarea
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault()
              onExit(true)
            } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              onExit(true)
            } else if (e.key === 'Tab') e.preventDefault()
          }}
          spellCheck={false}
          placeholder="付箋の内容を入力…  (Esc で保存)"
        />
        <div className="foot">
          <span>
            <kbd>Esc</kbd> save
          </span>
          <span>
            <kbd>⌘/⌃ →</kbd> save
          </span>
          <span>
            <kbd>Enter</kbd> newline
          </span>
        </div>
      </div>
    </div>
  )
}
