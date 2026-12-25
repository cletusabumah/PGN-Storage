import { CodecError } from './errors'
import { numberedMove, type Game, type Result } from './transcript'

const MAX_LINE_LENGTH = 79

/** Writes the games in order. The headers are the same for every message and reveal nothing about it. */
export function formatPgn(games: Game[]): string {
  return games.map((game, index) => formatGame(game, index + 1)).join('\n')
}

function formatGame({ plies, result }: Game, round: number): string {
  const tags = {
    Event: 'PGN Storage',
    Site: '?',
    Date: '????.??.??',
    Round: round,
    White: '?',
    Black: '?',
    Result: result,
  }
  const words = plies.map((ply, i) => (i % 2 === 0 ? numberedMove(i, ply.san) : ply.san))
  return [
    ...Object.entries(tags).map(([name, value]) => `[${name} "${value}"]`),
    '',
    ...wrap([...words, result]),
    '',
  ].join('\n')
}

function wrap(words: string[]): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    if (line && line.length + 1 + word.length > MAX_LINE_LENGTH) {
      lines.push(line)
      line = word
    } else {
      line = line ? `${line} ${word}` : word
    }
  }
  return [...lines, line]
}

export interface ParsedGame {
  /** The FEN header, present when a game starts from a custom position. */
  fen: string | null
  /** The mainline as written, without variations, comments or annotations. */
  moves: string[]
  result: Result | null
}

const TOKEN = new RegExp(
  [
    // Whitespace, {comments}, ;comments, %escaped lines, $annotations and !? marks.
    /\s+|\{[^}]*\}|;[^\n]*|(?<=^|\n)%[^\n]*|\$\d+|[!?]+/,
    /\[\s*(?<tag>\w+)\s*"(?<value>(?:[^"\\]|\\.)*)"\s*\]/,
    /(?<open>\()|(?<close>\))/,
    /(?<result>(?:1-0|0-1|1\/2-1\/2)(?![\w/-])|\*)/,
    /(?<number>\d+)(?![\w/-])|\.+/,
    /(?<move>[^\s.(){}[\];$*]+)/,
  ]
    .map((part) => part.source)
    .join('|'),
  'y',
)

/** Splits a PGN into its games. Moves are only read here; `decodePgn` checks that they are legal. */
export function parsePgn(source: string): ParsedGame[] {
  const games: ParsedGame[] = []
  let game: ParsedGame | null = null
  let depth = 0 // how many variations deep we are
  let position = 0

  while (position < source.length) {
    TOKEN.lastIndex = position
    const token = TOKEN.exec(source)
    if (!token) throw syntaxError(source, position)
    const { tag, value, open, close, result, number, move } = token.groups!

    if (open) {
      depth++
    } else if (close) {
      if (depth === 0) throw syntaxError(source, position)
      depth--
    } else if (depth === 0) {
      if (tag) {
        // Headers after moves belong to the next game, even if this one has no result.
        if (!game || game.moves.length > 0) games.push((game = newGame()))
        if (tag.toLowerCase() === 'fen') game.fen = value
      } else if (move) {
        if (!game) games.push((game = newGame()))
        game.moves.push(move)
      } else if (number) {
        const expected = Math.floor((game?.moves.length ?? 0) / 2) + 1
        if (Number(number) === 1 && expected > 1) {
          game = null // The numbering restarts, so a new game begins without headers or a result.
        } else if (Number(number) !== expected) {
          throw new CodecError(
            `Game ${games.length + (game ? 0 : 1)} has move number ${number} where ${expected} should be, so moves are missing or out of order.`,
          )
        }
      } else if (result) {
        if (!game) games.push((game = newGame()))
        game.result = result as Result
        game = null
      }
    }
    position = TOKEN.lastIndex
  }

  if (depth > 0)
    throw new CodecError('This PGN has a variation that is opened with ( but never closed.')
  return games
}

function newGame(): ParsedGame {
  return { fen: null, moves: [], result: null }
}

function syntaxError(source: string, position: number): CodecError {
  const line = source.slice(0, position).split('\n').length
  const character = source[position]
  if (character === '{') return new CodecError(`Line ${line}: this comment is never closed with }.`)
  if (character === '[')
    return new CodecError(`Line ${line}: this header is not written as [Name "value"].`)
  return new CodecError(`Line ${line}: “${character}” does not belong here.`)
}
