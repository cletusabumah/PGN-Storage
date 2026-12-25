import { Chess, DEFAULT_POSITION, type Square } from 'chess.js'
import { bitsToBytes, bytesToText } from './bits'
import { CodecError } from './errors'
import { runToEnd, type Job } from './job'
import { bitsAt, createMapping } from './mapping'
import { parsePgn } from './pgn'
import { numberedMove, playMove, type Game, type Ply, type Transcript } from './transcript'

/** Recovers the text from the moves of every game in a PGN. */
export function decodePgn(pgn: string): Transcript {
  return runToEnd(decodeJob(pgn))
}

/** The same as `decodePgn`, but pausable between moves. */
export function* decodeJob(pgn: string): Job<Transcript> {
  const parsedGames = parsePgn(pgn)
  if (parsedGames.length === 0) throw new CodecError('There are no chess games in this text.')

  const totalMoves = parsedGames.reduce((sum, game) => sum + game.moves.length, 0)
  let movesRead = 0
  let bits = ''
  const games: Game[] = []

  for (const [index, { fen, moves, result }] of parsedGames.entries()) {
    const gameName = `Game ${index + 1}`
    if (fen !== null && !isStartingPosition(fen)) {
      throw new CodecError(
        `${gameName} starts from a custom position. Messages are only stored in games from the normal starting position.`,
      )
    }

    const chess = new Chess()
    const plies: Ply[] = []
    for (const written of moves) {
      const moveName = `${gameName}: ${numberedMove(plies.length, shorten(written))}`
      const mapping = createMapping(chess)
      const uci = readMove(chess, mapping.moves, written, moveName)
      const rank = mapping.moves.indexOf(uci)
      const moveBits = bitsAt(mapping, rank)
      if (moveBits === null) {
        throw new CodecError(
          `${moveName} is legal but carries no bits. Only the first ${mapping.choices} of the ${mapping.moves.length} legal moves are mapped, and ${uci} is number ${rank + 1}.`,
        )
      }
      playMove(chess, plies, {
        uci,
        legalMoves: mapping.moves.length,
        bits: moveBits,
        offset: bits.length,
      })
      bits += moveBits
      yield ++movesRead / totalMoves
    }
    games.push({ plies, result: result ?? '*' })
  }

  // Bytes can straddle two games, so padding only means something once all the bits are joined.
  const padding = bits.length % 8
  const messageEnd = bits.length - padding
  const leftover = bits.slice(messageEnd)
  if (leftover.includes('1')) {
    throw new CodecError(
      `The moves end partway through a byte. The leftover bits should be all zeros, but they are ${leftover}, so moves are missing or were changed.`,
    )
  }
  return { text: bytesToText(bitsToBytes(bits.slice(0, messageEnd))), bits, padding, games }
}

/** Finds the one legal move that a written move stands for, as a UCI string. */
function readMove(chess: Chess, legal: string[], written: string, moveName: string): string {
  const matches = matchingMoves(chess, legal, written)
  if (matches.length === 0) {
    throw new CodecError(`${moveName} is not a legal move in this position.`)
  }
  if (matches.length > 1) {
    throw new CodecError(`${moveName} is ambiguous. It could mean ${matches.join(' or ')}.`)
  }
  return matches[0]
}

/**
 * The legal moves that fit a written move. chess.js can parse SAN too, but it accepts null moves and
 * settles for the first match when a move is ambiguous, either of which would corrupt the message.
 */
function matchingMoves(chess: Chess, legal: string[], written: string): string[] {
  const san = written.replace(/[+#]*[!?]*$/, '')
  const pieceOn = (uci: string) => chess.get(uci.slice(0, 2) as Square)?.type

  if (/^[O0]-[O0](-[O0])?$/.test(san)) {
    const rank = chess.turn() === 'w' ? 1 : 8
    const castling = `e${rank}${san.length > 3 ? 'c' : 'g'}${rank}`
    return legal.filter((uci) => uci === castling && pieceOn(uci) === 'k')
  }

  const match = /^([KQRBNP])?([a-h])?([1-8])?[x-]?([a-h][1-8])(?:=?([QRBNqrbn]))?$/.exec(san)
  if (!match) return []
  const [, letter, file, rank, to, promotion] = match
  // Without a letter it is a pawn move, unless the whole origin square is given, as in "g1f3".
  const piece = letter?.toLowerCase() ?? (file && rank ? undefined : 'p')

  return legal.filter(
    (uci) =>
      uci.slice(2, 4) === to &&
      (!file || uci[0] === file) &&
      (!rank || uci[1] === rank) &&
      (!promotion || uci[4] === promotion.toLowerCase()) &&
      (!piece || pieceOn(uci) === piece),
  )
}

function shorten(written: string): string {
  return written.length > 20 ? `${written.slice(0, 20)}…` : written
}

function isStartingPosition(fen: string): boolean {
  const position = (value: string) => value.trim().split(/\s+/).slice(0, 4).join(' ')
  return position(fen) === position(DEFAULT_POSITION)
}
