import type { Layer } from './types'

export function freshLayer(name = 'main'): Layer {
  return {
    id: 'L' + Math.random().toString(36).slice(2, 7),
    name,
    cells: {},
    arrows: [],
  }
}
