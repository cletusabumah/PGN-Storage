import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'
import { bitsAt, createMapping } from '../codec/mapping'
import type { Game, Ply } from '../codec/transcript'

/** Finds which game a step of the whole message falls in, and how many of its moves have been played. */
export function locate(games: Game[], step: number) {
  let gameIndex = 0
  let played = step
  while (played > games[gameIndex].plies.length) {
    played -= games[gameIndex].plies.length
    gameIndex++
  }
  const game = games[gameIndex]
  const ply: Ply | undefined = game.plies[played - 1]
  return { gameIndex, game, played, ply }
}

export interface PlacedPiece {
  /** The square the piece started the game on. It names the piece, so the board can animate it. */
  id: string
  square: Square
  type: PieceSymbol
  color: Color
}

/** Where every piece stands after `plies`, always listed in the same order. */
export function placePieces(plies: Ply[]): PlacedPiece[] {
  const ids = trackPieces(plies)
  return new Chess(plies.at(-1)?.after)
    .board()
    .flat()
    .filter((piece) => piece !== null)
    .map((piece) => ({ ...piece, id: ids.get(piece.square) ?? piece.square }))
    .sort((a, b) => (a.id < b.id ? -1 : 1))
}

/** Follows each piece from its first square, and returns which one now stands on each square. */
function trackPieces(plies: Ply[]): Map<string, string> {
  const ids = new Map<string, string>()
  for (const file of 'abcdefgh') {
    for (const rank of '1278') ids.set(file + rank, file + rank)
  }
  const move = (from: string, to: string) => {
    ids.set(to, ids.get(from)!)
    ids.delete(from)
  }
  for (const { uci, san } of plies) {
    const from = uci.slice(0, 2)
    const to = uci.slice(2, 4)
    const isEnPassant = /^[a-h]x/.test(san) && !ids.has(to)
    if (isEnPassant) ids.delete(to[0] + from[1])
    move(from, to)
    if (san.startsWith('O-O-O')) move(`a${from[1]}`, `d${from[1]}`)
    else if (san.startsWith('O-O')) move(`h${from[1]}`, `f${from[1]}`)
  }
  return ids
}

export interface Choice {
  uci: string
  san: string
  /** Null when the move is legal but left out of the mapping. */
  bits: string | null
}

/** Every legal move of a position in mapping order, with the bits it stands for. */
export function listChoices(fen: string): Choice[] {
  const chess = new Chess(fen)
  const mapping = createMapping(chess)
  const sans = new Map(chess.moves({ verbose: true }).map((move) => [move.lan, move.san]))
  return mapping.moves.map((uci, index) => ({
    uci,
    san: sans.get(uci) ?? uci,
    bits: bitsAt(mapping, index),
  }))
}
