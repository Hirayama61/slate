export type Dir = 'h' | 'j' | 'k' | 'l'

export type Command =
  | { type: 'JUMP'; suji: number; dan: number }
  | { type: 'MOVE'; count: number; dir: Dir }
  | { type: 'X' }
  | { type: 'DD' }
  | { type: 'YY' }
  | { type: 'P' }
  | { type: 'JUMP_HOME' }
  | { type: 'JUMP_END' }
  | { type: 'UNDO' }
  | { type: 'ARROW'; dir: Dir }
  | { type: 'INSERT' }
  | { type: 'SEARCH_MODE' }
  | { type: 'CMD_MODE' }
  | { type: 'HELP' }
  | { type: 'SEARCH_NEXT'; dir: 1 | -1 }

export type MatchResult =
  | { kind: 'done'; cmd: Command }
  | { kind: 'pending' }
  | { kind: 'reject' }
