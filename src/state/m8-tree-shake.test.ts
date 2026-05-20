import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const DIST = join(process.cwd(), 'dist', 'assets')

const DEV_HOOK_NAMES = [
  '__demoLoad',
  '__setCursor',
  '__setMode',
  '__setEditBuffer',
  '__setZoom',
  '__setShowHelp',
  '__setShowExport',
  '__resetAll',
] as const

// import.meta.env.DEV の静的置換(Vite/Rollup)で本体が dead code 化し、
// production バンドルから除去されることを保証する(03 §12 MUST)。
// build 成果物の有無は前提:dist が無いテストはスキップして CI の独立性を保つ。
describe('M8 — dev hook tree-shake (03 §12)', () => {
  if (!existsSync(DIST)) {
    it.skip('skipped: dist/ missing — run `npm run build` first', () => {})
    return
  }
  const jsFiles = readdirSync(DIST).filter((f) => f.endsWith('.js'))
  const bundles = jsFiles.map((f) => readFileSync(join(DIST, f), 'utf8'))

  for (const name of DEV_HOOK_NAMES) {
    it(`production bundle contains no reference to ${name}`, () => {
      for (const src of bundles) {
        expect(src.includes(name)).toBe(false)
      }
    })
  }
})
