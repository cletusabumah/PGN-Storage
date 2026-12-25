import { Chess } from 'chess.js'
import { bytesToBits, textToBytes } from './bits'
import { runToEnd, type Job } from './job'
import { createMapping, moveFor } from './mapping'
import { playMove, type Game, type Ply, type Result, type Transcript } from './transcript'

/** Turns text into as many legal chess games as its bits need. */
export function encodeText(text: string): Transcript {
  return runToEnd(encodeJob(text))
}

/** The same as `encodeText`, but pausable between moves. */
export function* encodeJob(text: string): Job<Transcript> {
  const message = bytesToBits(textToBytes(text))
  const games: Game[] = []
  let chess = new Chess()
  let plies: Ply[] = []
  let offset = 0

  while (offset < message.length) {
    if (chess.isGameOver()) {
      games.push({ plies, result: resultOf(chess) })
      chess = new Chess()
      plies = []
    }
    const mapping = createMapping(chess)
    const k = mapping.bitsPerMove
    const bits = message.slice(offset, offset + k).padEnd(k, '0')
    playMove(chess, plies, {
      uci: moveFor(mapping, bits),
      legalMoves: mapping.moves.length,
      bits,
      offset,
    })
    offset += k
    yield offset / message.length
  }
  games.push({ plies, result: resultOf(chess) })

  const padding = offset - message.length
  return { text, bits: message + '0'.repeat(padding), padding, games }
}

function resultOf(chess: Chess): Result {
  if (chess.isCheckmate()) return chess.turn() === 'w' ? '0-1' : '1-0'
  return chess.isGameOver() ? '1/2-1/2' : '*'
}
