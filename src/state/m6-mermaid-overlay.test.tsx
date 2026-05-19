// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { exportMermaid } from '../mermaid'

beforeEach(() => {
  vi.useFakeTimers()
  window.localStorage.clear()
})
afterEach(() => {
  cleanup()
  vi.runOnlyPendingTimers()
  vi.useRealTimers()
})

function press(init: KeyboardEventInit) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', init))
  })
}

function runCmd(container: HTMLElement, value: string) {
  press({ key: ':' })
  const input = container.querySelector('.cmdbar input') as HTMLInputElement
  act(() => {
    fireEvent.change(input, { target: { value } })
  })
  act(() => {
    fireEvent.keyDown(input, { key: 'Enter' })
  })
}

describe('M6 — help overlay (? / :help)', () => {
  it('? opens help, ? closes, brand is "Slate"', () => {
    const { container } = render(<App />)
    press({ key: '?' })
    const ov = container.querySelector('.overlay .ov-head .ttl')
    expect(ov?.textContent).toBe('HELP')
    expect(container.querySelector('.ov-head')?.textContent).toContain(
      'Slate — Vim 9×9 board',
    )
    press({ key: '?' })
    expect(container.querySelector('.overlay')).toBeNull()
  })

  it(':help opens; Esc closes', () => {
    const { container } = render(<App />)
    runCmd(container, 'help')
    expect(container.querySelector('.overlay')).toBeTruthy()
    press({ key: 'Escape' })
    expect(container.querySelector('.overlay')).toBeNull()
  })

  it('backdrop click closes help', () => {
    const { container } = render(<App />)
    press({ key: '?' })
    const bg = container.querySelector('.overlay-bg') as HTMLElement
    act(() => {
      fireEvent.click(bg)
    })
    expect(container.querySelector('.overlay')).toBeNull()
  })
})

describe('M6 — export overlay (:export / :mermaid / :e)', () => {
  it(':export opens overlay with EXPORT header and layer name', () => {
    const { container } = render(<App />)
    runCmd(container, 'export')
    expect(container.querySelector('.ov-head .ttl')?.textContent).toBe(
      'EXPORT',
    )
    expect(container.querySelector('.ov-head')?.textContent).toContain(
      'flowchart TD — layer: main',
    )
  })

  it(':mermaid and :e aliases also open it; empty layer preview', () => {
    const { container } = render(<App />)
    runCmd(container, 'mermaid')
    const ta = container.querySelector(
      '.export-pane textarea',
    ) as HTMLTextAreaElement
    expect(ta.value).toBe('flowchart TD')
    expect(container.querySelector('.preview')?.textContent).toContain(
      'empty layer',
    )
    press({ key: 'Escape' })
    runCmd(container, 'e')
    expect(container.querySelector('.ov-head .ttl')?.textContent).toBe(
      'EXPORT',
    )
  })

  it('export source matches exportMermaid (03 §10) for populated layer', () => {
    const { container } = render(<App />)
    press({ key: 'i' })
    const editor = container.querySelector(
      '.focus-editor textarea',
    ) as HTMLTextAreaElement
    act(() => {
      fireEvent.change(editor, { target: { value: 'root note' } })
    })
    act(() => {
      fireEvent.keyDown(editor, { key: 'Escape' })
    })
    press({ key: 'z' })
    press({ key: 'l' })

    runCmd(container, 'export')
    const ta = container.querySelector(
      '.export-pane textarea',
    ) as HTMLTextAreaElement
    const expected = exportMermaid(
      {
        cells: { '4,4': { text: 'root note' } },
        arrows: [{ fromCol: 4, fromRow: 4, dir: 'l' }],
      },
      { direction: 'TD' },
    )
    expect(ta.value).toBe(expected)
    expect(ta.value).toBe(
      'flowchart TD\n    n55["root note"]\n    n45["4五"]\n    n55 --> n45',
    )
  })

  it('global Cmd/Ctrl+C copies source and shows ✓ copied', () => {
    const writeText = vi.fn()
    Object.assign(navigator, { clipboard: { writeText } })
    const { container } = render(<App />)
    runCmd(container, 'export')
    press({ key: 'c', metaKey: true })
    expect(writeText).toHaveBeenCalledWith('flowchart TD')
    expect(container.querySelector('.ov-head .esc')?.textContent).toContain(
      '✓ copied',
    )
  })
})
