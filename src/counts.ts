import type { Transcript } from './codec/transcript'

export function countBytes({ bits, padding }: Transcript): string {
  const messageBits = bits.length - padding
  return `${count(messageBits / 8, 'byte')}, ${count(messageBits, 'bit')}`
}

export function countPlies({ games }: Transcript): string {
  const plies = games.reduce((sum, game) => sum + game.plies.length, 0)
  return `${count(plies, 'ply', 'plies')} in ${count(games.length, 'game')}`
}

export function count(amount: number, singular: string, plural = `${singular}s`): string {
  return `${amount.toLocaleString('en')} ${amount === 1 ? singular : plural}`
}
