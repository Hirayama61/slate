import { useEffect, useRef } from 'react'
import type { Mode } from '../state/types'

interface CmdBarProps {
  mode: Mode
  value: string
  onChange: (v: string) => void
  onSubmit: () => void
  onCancel: () => void
  hint: string
}

export function CmdBar({
  mode,
  value,
  onChange,
  onSubmit,
  onCancel,
  hint,
}: CmdBarProps) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (mode === 'COMMAND' || mode === 'SEARCH') {
      ref.current?.focus()
    }
  }, [mode])

  if (mode !== 'COMMAND' && mode !== 'SEARCH') {
    return (
      <div className="cmdbar">
        <span className="hint">{hint}</span>
      </div>
    )
  }
  const prefix = mode === 'COMMAND' ? ':' : '/'
  return (
    <div className="cmdbar">
      <span className="pmpt">{prefix}</span>
      <input
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            onSubmit()
          } else if (e.key === 'Escape') {
            e.preventDefault()
            onCancel()
          }
        }}
        spellCheck={false}
        autoComplete="off"
      />
    </div>
  )
}
