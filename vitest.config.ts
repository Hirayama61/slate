import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  test: {
    // 既定は node(純関数テストは高速・jsdom 不要)。React フック /
    // keydown 統合テストはファイル冒頭の `// @vitest-environment jsdom`
    // で個別に jsdom 指定する。
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: [
        'src/key-engine/**',
        'src/coords/**',
        'src/mermaid/**',
        'src/history/**',
        'src/state/**',
      ],
      exclude: ['src/**/*.test.{ts,tsx}'],
    },
  },
})
