import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import {
  bitsAt,
  createMapping,
  indexOfValue,
  legalUciMoves,
  moveFor,
  valueAt,
} from '../src/codec/mapping'

describe('the opening position', () => {
  const mapping = createMapping(new Chess())

  it('has 20 legal moves, which give 16 choices of 4 bits each', () => {
    const n = mapping.moves.length
    const k = Math.floor(Math.log2(n))
    expect({ n, k, M: 2 ** k }).toEqual({ n: 20, k: 4, M: 16 })
    expect(mapping).toMatchObject({ bitsPerMove: 4, choices: 16 })
  })

  it('maps the first 16 moves in descending UCI order and leaves out the other 4', () => {
    const table = mapping.moves.map((uci, index) => [uci, bitsAt(mapping, index)])
    expect(table).toEqual([
      ['h2h4', '0000'], //  0
      ['h2h3', '1111'], // 15
      ['g2g4', '0001'], //  1
      ['g2g3', '1110'], // 14
      ['g1h3', '0010'], //  2
      ['g1f3', '1101'], // 13
      ['f2f4', '0011'], //  3
      ['f2f3', '1100'], // 12
      ['e2e4', '0100'], //  4
      ['e2e3', '1011'], // 11
      ['d2d4', '0101'], //  5
      ['d2d3', '1010'], // 10
      ['c2c4', '0110'], //  6
      ['c2c3', '1001'], //  9
      ['b2b4', '0111'], //  7
      ['b2b3', '1000'], //  8
      ['b1c3', null],
      ['b1a3', null],
      ['a2a4', null],
      ['a2a3', null],
    ])
  })
})

describe('values', () => {
  it.each([
    [1, [0]],
    [2, [0, 1]],
    [4, [0, 3, 1, 2]],
    [8, [0, 7, 1, 6, 2, 5, 3, 4]],
  ])('alternate between the low and high ends for M = %i', (choices, expected) => {
    expect(expected.map((_, index) => valueAt(index, choices))).toEqual(expected)
  })

  it('can be looked up in both directions for every size a chess position can need', () => {
    for (const choices of [1, 2, 4, 8, 16, 32, 64, 128]) {
      const values = Array.from({ length: choices }, (_, index) => valueAt(index, choices))
      expect(new Set(values).size).toBe(choices)
      expect(values.map((value) => indexOfValue(value, choices))).toEqual([...values.keys()])
    }
  })
})

describe('legal moves', () => {
  it('sorts promotions by their suffix: r, q, n, b', () => {
    const { moves } = createMapping(new Chess('8/4P3/8/8/8/k7/8/2K5 w - - 0 1'))
    expect(moves.slice(0, 4)).toEqual(['e7e8r', 'e7e8q', 'e7e8n', 'e7e8b'])
  })

  it('writes castling as a king move', () => {
    const { moves } = createMapping(new Chess('r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1'))
    expect(moves).toContain('e8g8')
    expect(moves).toContain('e8c8')
  })

  it('gives a forced move zero bits', () => {
    const mapping = createMapping(new Chess('7k/8/6K1/8/8/8/8/R7 b - - 0 1'))
    expect(mapping).toEqual({ moves: ['h8g8'], choices: 1, bitsPerMove: 0 })
    expect(bitsAt(mapping, 0)).toBe('')
    expect(moveFor(mapping, '')).toBe('h8g8')
  })

  it('matches the list that chess.js gives, in every position of a varied set of games', () => {
    const seen = { castling: 0, enPassant: 0, promotion: 0 }
    let chess = new Chess()
    let random = 7
    for (let i = 0; i < 600; i++) {
      if (chess.isGameOver()) chess = new Chess()
      const reference = chess.moves({ verbose: true })
      expect(legalUciMoves(chess).sort()).toEqual(reference.map((move) => move.lan).sort())

      // Play the unusual moves whenever they come up, and otherwise a pseudorandom one.
      const castling = reference.find((move) => move.isKingsideCastle() || move.isQueensideCastle())
      const enPassant = reference.find((move) => move.isEnPassant())
      const promotion = reference.find((move) => move.isPromotion())
      if (castling) seen.castling++
      if (enPassant) seen.enPassant++
      if (promotion) seen.promotion++
      random = (Math.imul(random, 1103515245) + 12345) >>> 0
      chess.move(
        castling ?? enPassant ?? promotion ?? reference[(random >>> 16) % reference.length],
      )
    }
    expect(Object.values(seen).every((count) => count > 0)).toBe(true)
  })
})
