import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { encodeText } from '../src/codec'
import { playMove, type Ply } from '../src/codec/transcript'
import { glossGame } from '../src/replay/gloss'
import { listChoices, locate, placePieces } from '../src/replay/position'

describe('the characters under the bits', () => {
  const gloss = (text: string) =>
    glossGame(encodeText(text).games[0], text).map((runs) =>
      runs.map(({ bits, label }) => (label ? `${bits} ${label}` : bits)),
    )

  it('begin under the first bit of each character', () => {
    // Moves carry 4 or 5 bits and characters 8 or more, so characters can begin partway through a move.
    const text = 'hello world!'
    const runs = glossGame(encodeText(text).games[0], text).flat()
    const labels = runs.map((run) => run.label).filter((label) => label !== null)
    expect(labels).toEqual([...'hello', '␣', ...'world!', 'padding'])
    expect(gloss(text).slice(8, 11)).toEqual([['01101 o'], ['111', '0 ␣'], ['01000']])
  })

  it('leave forced moves empty', () => {
    expect(gloss('bishop')[9]).toEqual([])
  })

  it('stand in for characters that cannot be seen', () => {
    const text = '\n\u200D'
    const labels = glossGame(encodeText(text).games[0], text)
      .flat()
      .map((run) => run.label)
    expect(labels.filter(Boolean)).toEqual(['↵', 'U+200D'])
  })

  it('carry on into the next game', () => {
    const text = 'Every message becomes a game of chess. '.repeat(12)
    const { games, bits } = encodeText(text)
    const runs = games.flatMap((game) => glossGame(game, text)).flat()
    expect(runs.map((run) => run.bits).join('')).toBe(bits)
  })
})

describe('the board', () => {
  function play(sans: string[]): Ply[] {
    const chess = new Chess()
    const plies: Ply[] = []
    for (const san of sans) {
      const { lan } = new Chess(chess.fen()).move(san)
      playMove(chess, plies, { uci: lan, legalMoves: 0, bits: '', offset: 0 })
    }
    return plies
  }
  const squares = (plies: Ply[]) =>
    new Map(placePieces(plies).map(({ id, square }) => [id, square]))

  it('follows each piece through castling, en passant and promotion', () => {
    const castled = squares(play(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O']))
    expect([castled.get('e1'), castled.get('h1')]).toEqual(['g1', 'f1'])

    const enPassant = squares(play(['e4', 'a6', 'e5', 'd5', 'exd6']))
    expect([enPassant.get('e2'), enPassant.has('d7')]).toEqual(['d6', false])

    const promoted = placePieces(
      play(['a4', 'b5', 'axb5', 'a6', 'bxa6', 'Bb7', 'axb7', 'e6', 'bxa8=Q']),
    )
    expect(promoted.find(({ id }) => id === 'a2')).toMatchObject({ square: 'a8', type: 'q' })
  })

  it('moves only the piece that was played, in every position of a long game', () => {
    const { plies } = encodeText('Every pawn is a potential queen. '.repeat(6)).games[0]
    let before = squares([])
    for (const [index, { uci, san }] of plies.entries()) {
      const after = squares(plies.slice(0, index + 1))
      const moved = [...after].filter(([id, square]) => before.get(id) !== square)
      expect(moved).toHaveLength(san.startsWith('O-O') ? 2 : 1)
      const [id, square] = moved.find(([, to]) => to === uci.slice(2, 4))!
      expect(before.get(id)! + square).toBe(uci.slice(0, 4))
      before = after
    }
  })

  it('finds the game that a step belongs to, even past games without moves', () => {
    const { games } = encodeText('A')
    const withEmptyGame = [{ plies: [], result: '*' as const }, ...games]
    expect(locate(withEmptyGame, 0)).toMatchObject({ gameIndex: 0, played: 0, ply: undefined })
    expect(locate(withEmptyGame, 1)).toMatchObject({ gameIndex: 1, played: 1, ply: { san: 'e4' } })
  })

  it('lists every legal move with its notation and bits', () => {
    const choices = listChoices(new Chess().fen())
    expect(choices).toHaveLength(20)
    expect(choices[4]).toEqual({ uci: 'g1h3', san: 'Nh3', bits: '0010' })
    expect(choices[19]).toEqual({ uci: 'a2a3', san: 'a3', bits: null })
  })
})
