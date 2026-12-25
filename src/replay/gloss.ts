import type { Game } from '../codec/transcript'

/** Bits of one move that belong to a single character, or to the padding. */
export interface Run {
  bits: string
  /** What to write underneath. Null when the character already began under an earlier move. */
  label: string | null
  /** Whether the same character carries on under the next move. */
  continues: boolean
  isPadding: boolean
}

/** Cuts each move's bits wherever one character of `text` ends and the next begins. */
export function glossGame(game: Game, text: string): Run[][] {
  const characters = characterSpans(text)
  let index = 0
  let labelled = -1

  return game.plies.map(({ bits, offset }) => {
    const runs: Run[] = []
    const moveEnd = offset + bits.length
    for (let start = offset; start < moveEnd;) {
      while (index < characters.length && characters[index].end <= start) index++
      const character = characters[index]
      const end = Math.min(moveEnd, character?.end ?? moveEnd)
      runs.push({
        bits: bits.slice(start - offset, end - offset),
        label: index === labelled ? null : character ? visible(character.symbol) : 'padding',
        continues: end === moveEnd && character !== undefined && character.end > end,
        isPadding: character === undefined,
      })
      labelled = index
      start = end
    }
    return runs
  })
}

/** Each character along with the position in the message's bits where it ends. */
function characterSpans(text: string): { symbol: string; end: number }[] {
  let end = 0
  return Array.from(text, (symbol) => {
    end += utf8Length(symbol.codePointAt(0)!) * 8
    return { symbol, end }
  })
}

function utf8Length(codePoint: number): number {
  if (codePoint < 0x80) return 1
  if (codePoint < 0x800) return 2
  return codePoint < 0x10000 ? 3 : 4
}

const STAND_INS: Record<string, string> = { ' ': '␣', '\n': '↵', '\r': '␍', '\t': '⇥' }

/** Gives characters that cannot be seen on their own something to show. */
function visible(symbol: string): string {
  if (symbol in STAND_INS) return STAND_INS[symbol]
  if (!/[\p{C}\p{Z}\p{M}]/u.test(symbol)) return symbol
  return `U+${symbol.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`
}
