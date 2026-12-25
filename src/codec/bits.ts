import { CodecError } from './errors'

export function textToBytes(text: string): Uint8Array {
  // TextEncoder silently turns a lone surrogate into U+FFFD, so the text would not survive the trip.
  if (/\p{Surrogate}/u.test(text)) {
    throw new CodecError(
      'This text contains half of a broken character (a lone surrogate), which UTF-8 cannot store.',
    )
  }
  return new TextEncoder().encode(text)
}

export function bytesToText(bytes: Uint8Array): string {
  try {
    // fatal: refuse malformed UTF-8 instead of patching it with U+FFFD.
    // ignoreBOM: a leading U+FEFF is part of the message, so keep it.
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
  } catch {
    throw new CodecError('The moves decode to bytes that are not valid UTF-8 text.')
  }
}

/** Joins the bytes into a string of 0s and 1s, most significant bit first. */
export function bytesToBits(bytes: Uint8Array): string {
  let bits = ''
  for (const byte of bytes) bits += byte.toString(2).padStart(8, '0')
  return bits
}

/** The inverse of `bytesToBits`. `bits` must hold whole bytes. */
export function bitsToBytes(bits: string): Uint8Array {
  const bytes = new Uint8Array(bits.length / 8)
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(bits.slice(i * 8, i * 8 + 8), 2)
  }
  return bytes
}
