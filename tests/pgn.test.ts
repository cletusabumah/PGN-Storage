import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { decodePgn, encodeText, formatPgn } from '../src/codec'
import { parsePgn } from '../src/codec/pgn'

describe('exporting', () => {
  const secret = 'Meet me at noon. '
  const transcript = encodeText(secret.repeat(20))
  const pgn = formatPgn(transcript.games)
  const files = pgn.split(/\n(?=\[Event )/)

  it('writes a game as headers, moves and a result', () => {
    expect(formatPgn(encodeText('A').games)).toBe(
      `[Event "PGN Storage"]
[Site "?"]
[Date "????.??.??"]
[Round "1"]
[White "?"]
[Black "?"]
[Result "*"]

1. e4 Nh6 *
`,
    )
  })

  it('writes the games in order', () => {
    expect(files.length).toBeGreaterThan(2)
    expect(parsePgn(pgn).map((game) => game.moves)).toEqual(
      transcript.games.map((game) => game.plies.map((ply) => ply.san)),
    )
    expect(files.map((file) => /\[Round "(\d+)"\]/.exec(file)?.[1])).toEqual(
      files.map((_, index) => String(index + 1)),
    )
  })

  it('says nothing about the message or its length outside the moves', () => {
    expect(pgn).not.toMatch(/[{};]/)
    for (const file of files) {
      const headers = file.split('\n\n')[0].split('\n')
      expect(headers.filter((header) => !/^\[(Round|Result) /.test(header))).toEqual([
        '[Event "PGN Storage"]',
        '[Site "?"]',
        '[Date "????.??.??"]',
        '[White "?"]',
        '[Black "?"]',
      ])
    }
  })

  it('writes games that chess.js accepts in strict mode', () => {
    for (const [index, file] of files.entries()) {
      const chess = new Chess()
      chess.loadPgn(file, { strict: true })
      expect(chess.history()).toEqual(transcript.games[index].plies.map((ply) => ply.san))
    }
  })

  it('keeps every line under 80 characters', () => {
    expect(Math.max(...pgn.split('\n').map((line) => line.length))).toBeLessThan(80)
  })
})

describe('importing', () => {
  it.each([
    ['no move numbers', 'e4 Nh6'],
    ['no spaces after move numbers', '1.e4 Nh6'],
    ['a repeated number for Black', '1. e4 1... Nh6 *'],
    ['Windows line endings', '[Event "x"]\r\n\r\n1. e4\r\nNh6 *\r\n'],
    ['comments', '{first} 1. e4 {a ( bracket} Nh6 ; to the end of the line 2. d4\n*'],
    ['annotations', '1. e4! $1 Nh6?! $6 *'],
    [
      'variations, which are not the mainline',
      '1. e4 (1. d4 d5 (1... Nf6 2. c4)) Nh6 (1... e5 {1-0}) *',
    ],
    ['escaped lines', '% 1. d4 d5\n1. e4 Nh6 *'],
    ['quotes inside a header', '[Event "The \\"A\\" game"]\n\n1. e4 Nh6 *'],
    ['full origin squares', '1. e2-e4 Ng8h6'],
    ['the normal position spelled out', `[SetUp "1"]\n[FEN "${new Chess().fen()}"]\n\n1. e4 Nh6 *`],
  ])('reads a PGN with %s', (_, pgn) => {
    expect(decodePgn(pgn).text).toBe('A')
  })

  it.each([
    ['results', '1. e4 Nh6 * 1. e4 Nh6 *'],
    ['headers', '[Round "1"]\n\n1. e4 Nh6\n\n[Round "2"]\n\n1. e4 Nh6'],
    ['restarted numbering', '1. e4 Nh6\n\n1. e4 Nh6'],
  ])('tells games apart by their %s', (_, pgn) => {
    expect(decodePgn(pgn).text).toBe('AA')
  })

  it('reads castling, checks, captures and promotions, even when written loosely', () => {
    const text = 'Every pawn is a potential queen. '.repeat(6)
    const { games } = encodeText(text)
    const moves = games.flatMap((game) => game.plies.map((ply) => ply.san)).join(' ')
    const kinds = [/O-O/, /\+/, /#/, /x/, /=[QRBN]/, /[QRBN][a-h1-8]x?[a-h][1-8]/]
    expect(kinds.filter((kind) => !kind.test(moves))).toEqual([])

    const looselyWritten = formatPgn(games)
      .replaceAll('O', '0')
      .replaceAll(/[+#=x]/g, '')
    expect(decodePgn(looselyWritten).text).toBe(text)
  })

  it.each([
    ['an unclosed comment', '1. e4\n{oops', 'Line 2: this comment is never closed'],
    ['an unclosed variation', '1. e4 (1. d4', 'never closed'],
    ['a stray bracket', '1. e4 Nh6)', '“)” does not belong here'],
    ['a malformed header', '[Event x]\n1. e4', 'Line 1: this header'],
    ['missing moves', '1. e4 Nh6 3. d4', 'move number 3 where 2 should be'],
    ['a custom position', '[FEN "4k3/8/8/8/8/8/8/4K2R w K - 0 1"]\n\n1. O-O', 'custom position'],
  ])('refuses %s', (_, pgn, message) => {
    expect(() => decodePgn(pgn)).toThrow(message)
  })
})
