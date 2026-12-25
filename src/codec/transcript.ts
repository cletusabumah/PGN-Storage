import { DEFAULT_POSITION, type Chess } from 'chess.js'

export type Result = '1-0' | '0-1' | '1/2-1/2' | '*'

/** One half-move and the data it carries. */
export interface Ply {
  uci: string
  san: string
  /** The position before the move, as FEN. */
  before: string
  /** The position after the move, as FEN. */
  after: string
  /** n, the number of legal moves there were to choose from. */
  legalMoves: number
  /** The k bits this move carries, including any padding. Empty when the move was forced. */
  bits: string
  /** Where `bits` starts within the joined bits of all games. */
  offset: number
}

export interface Game {
  plies: Ply[]
  result: Result
}

/** A message alongside the games that carry it. Encoding and decoding both produce one. */
export interface Transcript {
  text: string
  /** The bits of every move in order: the message, then any padding. */
  bits: string
  /** How many zeros at the end of `bits` are padding rather than message. */
  padding: number
  games: Game[]
}

/** Plays a legal move and records it at the end of `plies`. */
export function playMove(
  chess: Chess,
  plies: Ply[],
  move: Pick<Ply, 'uci' | 'legalMoves' | 'bits' | 'offset'>,
): void {
  const { uci } = move
  const played = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  plies.push({
    ...move,
    san: played.san,
    before: plies.at(-1)?.after ?? DEFAULT_POSITION,
    after: played.after,
  })
}

/** Writes a move the way players do: "3. Nf3" for White, "3... Nf6" for Black. */
export function numberedMove(plyIndex: number, san: string): string {
  return `${Math.floor(plyIndex / 2) + 1}${plyIndex % 2 === 0 ? '.' : '...'} ${san}`
}
