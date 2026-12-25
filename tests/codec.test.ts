import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { CodecError, decodeJob, decodePgn, encodeJob, encodeText, formatPgn } from '../src/codec'
import { runInSlices } from '../src/codec/job'
import type { Transcript } from '../src/codec/transcript'

const roundTrip = (text: string) => decodePgn(formatPgn(encodeText(text).games)).text
const allPlies = ({ games }: Transcript) => games.flatMap((game) => game.plies)

describe('the letter A', () => {
  it('is 01000001, so 0100 plays e4 and 0001 plays Nh6', () => {
    const { bits, padding, games } = encodeText('A')
    expect(bits).toBe('01000001')
    expect(padding).toBe(0)
    expect(games).toHaveLength(1)
    expect(games[0].plies).toMatchObject([
      { san: 'e4', uci: 'e2e4', legalMoves: 20, bits: '0100', offset: 0 },
      { san: 'Nh6', uci: 'g8h6', legalMoves: 20, bits: '0001', offset: 4 },
    ])
  })

  it('comes back from 1. e4 Nh6', () => {
    expect(decodePgn('1. e4 Nh6').text).toBe('A')
  })
})

describe('round trips', () => {
  it.each([
    ['hello world!', 'hello world!'],
    ['emoji', '😀🎉♞ 👩🏽‍🚀 🇬🇭'],
    ['several scripts', 'Straße, žluťoučký, Ελλάδα, 日本語, العربية, हिन्दी'],
    ['line breaks, tabs and trailing spaces', 'one\n\r\n\ttwo  \n'],
    ['a leading byte order mark', '\uFEFFtext'],
    ['zero bytes at the end', 'end\0\0'],
    ['every ASCII character', String.fromCharCode(...Array(128).keys())],
    ['an empty message', ''],
  ])('%s', (_, text) => {
    expect(roundTrip(text)).toBe(text)
  })

  it('a message that needs several games', () => {
    const text = 'Every message becomes a game of chess. ♟️ '.repeat(12)
    const { games } = encodeText(text)
    expect(games.length).toBeGreaterThan(2)
    expect(roundTrip(text)).toBe(text)
  })
})

describe('several games', () => {
  const text = 'Every message becomes a game of chess. '.repeat(12)
  const transcript = encodeText(text)

  it('start only when the last game is over, always from the starting position', () => {
    const results = transcript.games.map((game) => game.result)
    expect(results).toEqual(['1-0', '1/2-1/2', '1/2-1/2', '*'])

    for (const { plies, result } of transcript.games) {
      const chess = new Chess()
      for (const { san } of plies) {
        expect(chess.isGameOver()).toBe(false)
        chess.move(san, { strict: true })
      }
      expect(chess.isGameOver()).toBe(result !== '*')
    }
  })

  it('carry on mid-byte, so their bits are joined before the padding is checked', () => {
    const lastGame = transcript.games.at(-1)!
    expect(lastGame.plies[0].offset % 8).toBe(6)

    // 0100 and 0001 are half a byte each. Only together do they make 01000001.
    expect(decodePgn('1. e4 *\n\n1. g4 *').text).toBe('A')
  })

  it('stop when the message does, even if that is exactly when a game ends', () => {
    const { games } = encodeText(text.slice(0, 84))
    expect(games).toHaveLength(1)
    expect(games[0].result).toBe('1-0')
  })
})

describe('forced moves', () => {
  it('are played without using up any bits', () => {
    const { bits, games } = encodeText('bishop')
    const { plies } = games[0]
    const forced = plies.findIndex((ply) => ply.legalMoves === 1)
    expect(plies[forced]).toMatchObject({ san: 'Kxf7', bits: '', offset: 38 })
    expect(plies[forced + 1]).toMatchObject({ san: 'Nf3', bits: '1101', offset: 38 })
    expect(plies.map((ply) => ply.bits).join('')).toBe(bits)
  })

  it('add no bits when decoding', () => {
    expect(roundTrip('bishop')).toBe('bishop')
  })
})

describe('padding', () => {
  it('fills up the last group on the right with zeros', () => {
    const transcript = encodeText('hello world!')
    const lastMove = allPlies(transcript).at(-1)!
    expect(transcript.padding).toBe(2)
    expect(lastMove.bits).toBe('0100') // the final 01 of "!", then 00
    expect(transcript.bits).toHaveLength(12 * 8 + 2)
    expect(decodePgn(formatPgn(transcript.games)).padding).toBe(2)
  })

  it('never reaches a whole byte, so it cannot be mistaken for text', () => {
    for (let length = 1; length <= 60; length++) {
      expect(encodeText('chess'.repeat(12).slice(0, length)).padding).toBeLessThan(8)
    }
  })

  it('is refused when it is not all zeros', () => {
    expect(() => decodePgn('1. e4')).toThrow('should be all zeros, but they are 0100')
  })

  it('is dropped when it is all zeros', () => {
    expect(decodePgn('1. h4')).toMatchObject({ text: '', bits: '0000', padding: 4 })
  })
})

describe('invalid input', () => {
  it.each([
    ['an illegal move', '1. e4 Ke7', 'Game 1: 1... Ke7 is not a legal move'],
    [
      'an illegal move in a later game',
      '1. e4 Nh6 *\n\n1. e4 e4 *',
      'Game 2: 1... e4 is not a legal move',
    ],
    [
      'a move after checkmate',
      '1. f4 h6 2. g4 e6 3. h3 Qh4# 4. a3',
      'Game 1: 4. a3 is not a legal move',
    ],
    ['a null move', '1. -- e5', 'Game 1: 1. -- is not a legal move'],
    ['a legal move outside the mapping', '1. a3', 'a2a3 is number 20'],
    ['a move that could mean two things', '1. d4 h6 2. Nf3 h5 3. Nd2', 'f3d2 or b1d2'],
    ['bytes that are not UTF-8', '1. h3 h5', 'not valid UTF-8'],
    ['text that is not chess', 'hello world!', 'Game 1: 1. hello is not a legal move'],
    ['nothing at all', ' \n ', 'no chess games'],
  ])('refuses %s', (_, pgn, message) => {
    expect(() => decodePgn(pgn)).toThrow(CodecError)
    expect(() => decodePgn(pgn)).toThrow(message)
  })

  it('refuses a message with its last move missing', () => {
    const pgn = formatPgn(encodeText('hello 😀').games)
    expect(() => decodePgn(pgn.replace(/\S+ \*\n$/, '*\n'))).toThrow(CodecError)
  })

  it('refuses text that UTF-8 cannot store', () => {
    expect(() => encodeText('half an emoji: \uD83D')).toThrow('lone surrogate')
  })
})

describe('running in slices', () => {
  const text = 'Slices share the main thread. '.repeat(4)

  it('gives the same result as running straight through', async () => {
    const progress: number[] = []
    const onProgress = (value: number) => progress.push(value)
    const { signal } = new AbortController()

    const encoded = await runInSlices(encodeJob(text), signal, onProgress, 1)
    expect(encoded).toEqual(encodeText(text))
    expect(progress.length).toBeGreaterThan(1)
    expect(progress).toEqual(progress.toSorted((a, b) => a - b))

    const decoded = await runInSlices(decodeJob(formatPgn(encoded.games)), signal, onProgress, 1)
    expect(decoded).toEqual(encoded)
  })

  it('stops when it is aborted', async () => {
    const controller = new AbortController()
    const run = runInSlices(encodeJob(text), controller.signal, () => controller.abort(), 1)
    await expect(run).rejects.toThrow('aborted')
  })
})
