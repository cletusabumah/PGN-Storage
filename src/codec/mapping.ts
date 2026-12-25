import type { Chess, Square } from 'chess.js'

/** How the legal moves of one position stand for bits. */
export interface Mapping {
  /** All n legal moves as UCI strings, in descending order. Only the first `choices` carry bits. */
  moves: string[]
  /** M = 2^k, the number of moves that carry bits. */
  choices: number
  /** k = floor(log2(n)), the number of bits one move carries. A forced move carries none. */
  bitsPerMove: number
}

/** Builds the mapping for the side to move. */
export function createMapping(chess: Chess): Mapping {
  const moves = legalUciMoves(chess).sort(descending)
  if (moves.length === 0) return { moves, choices: 0, bitsPerMove: 0 }
  const bitsPerMove = 31 - Math.clz32(moves.length) // floor(log2(n)) without rounding error
  return { moves, choices: 2 ** bitsPerMove, bitsPerMove }
}

/** The bits that the move at `index` stands for, or null if that move is left out of the mapping. */
export function bitsAt({ choices, bitsPerMove }: Mapping, index: number): string | null {
  if (index >= choices) return null
  if (bitsPerMove === 0) return ''
  return valueAt(index, choices).toString(2).padStart(bitsPerMove, '0')
}

/** The move that stands for `bits`, which must be exactly `bitsPerMove` long. */
export function moveFor({ moves, choices, bitsPerMove }: Mapping, bits: string): string {
  const value = bitsPerMove === 0 ? 0 : Number.parseInt(bits, 2)
  return moves[indexOfValue(value, choices)]
}

/** Values alternate between the low and high ends: 0, M-1, 1, M-2, 2, M-3, ... */
export function valueAt(index: number, choices: number): number {
  return index % 2 === 0 ? index / 2 : choices - (index + 1) / 2
}

/** The inverse of `valueAt`. */
export function indexOfValue(value: number, choices: number): number {
  return value < choices / 2 ? value * 2 : (choices - value) * 2 - 1
}

/**
 * Lists every legal move as a UCI string, such as "e2e4" or "e7e8q".
 *
 * `chess.moves({ verbose: true })` offers these directly, but it regenerates the whole move list for
 * every move it returns, which makes encoding about five times slower. Asking for one square at a
 * time gives the origin, and the SAN gives the destination.
 */
export function legalUciMoves(chess: Chess): string[] {
  const moves: string[] = []
  const turn = chess.turn()
  for (const piece of chess.board().flat()) {
    if (piece?.color !== turn) continue
    for (const san of chess.moves({ square: piece.square })) {
      moves.push(piece.square + destination(san, piece.square))
    }
  }
  return moves
}

/** Reads where a move ends, plus any promotion piece, from its SAN. */
function destination(san: string, origin: Square): string {
  if (san.startsWith('O-O-O')) return `c${origin[1]}`
  if (san.startsWith('O-O')) return `g${origin[1]}`
  const match = /([a-h][1-8])(?:=([NBRQ]))?[+#]?$/.exec(san)
  if (!match) throw new Error(`Unexpected move from chess.js: ${san}`)
  return match[1] + (match[2] ?? '').toLowerCase()
}

/** Compares by character code, so the order is the same on every machine, unlike localeCompare. */
function descending(a: string, b: string): number {
  return a < b ? 1 : a > b ? -1 : 0
}
