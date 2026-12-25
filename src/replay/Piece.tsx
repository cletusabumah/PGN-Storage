import type { Color, PieceSymbol } from 'chess.js'
import type { ReactNode } from 'react'

const wideBase = <path d="M10 39v-3c0-1.5 1-2.5 2.5-2.5h20c1.5 0 2.5 1 2.5 2.5v3z" />
const narrowBase = <path d="M11.5 39v-3c0-1.5 1-2.5 2.5-2.5h17c1.5 0 2.5 1 2.5 2.5v3z" />

/** Each piece is drawn on a 45 by 45 square, as outlined shapes with a few lines on top. */
const DRAWINGS: Record<PieceSymbol, { shapes: ReactNode; lines: string; eye?: boolean }> = {
  p: {
    shapes: (
      <>
        <path d="M14.5 33.5c3.9-3.9 5-7.9 5.2-13h5.6c.2 5.1 1.3 9.1 5.2 13z" />
        <path d="M16.8 20.6c0-1.4 1-2.2 2.2-2.2h7c1.2 0 2.2.8 2.2 2.2z" />
        <circle cx="22.5" cy="13" r="5.6" />
        {narrowBase}
      </>
    ),
    lines: 'M14.5 33.5h16M17.8 20.6h9.4',
  },
  r: {
    shapes: (
      <>
        <path d="M14.3 33.5 15.7 17h13.6l1.4 16.5z" />
        <path d="M12.5 17V8.5h4.6v3h3.1v-3h4.6v3h3.1v-3h4.6V17z" />
        {wideBase}
      </>
    ),
    lines: 'M13 33.5h19M14 17h17',
  },
  b: {
    shapes: (
      <>
        <path d="M15 33.5c3.7-2.2 4.9-4.7 4.9-7.5h5.2c0 2.8 1.2 5.3 4.9 7.5z" />
        <path d="M22.5 8.3c-4.9 3.7-7.8 7.7-7 11.5.4 2 1.6 3.4 3 4.1h8c1.4-.7 2.6-2.1 3-4.1.8-3.8-2.1-7.8-7-11.5z" />
        <path d="M15.3 26.1c0-1.4 1-2.2 2.2-2.2h10c1.2 0 2.2.8 2.2 2.2z" />
        <circle cx="22.5" cy="6.4" r="2" />
        {wideBase}
      </>
    ),
    lines: 'M13 33.5h19M16.3 26.1h12.4M22.3 18.6l3.9-5.4',
  },
  n: {
    shapes: (
      <>
        <path d="M13.5 33.5c0-5 4.1-6.9 6.2-11-2 1-3.7 2.1-5.2 3.7-1.2 1.2-3.1 1.1-4.1-.3-1-1.5-.8-3.2.4-4.6 2.2-2.6 2.8-5.4 4.8-8l-.3-5.5 4.6 2.9c8.1.3 12.8 7.8 11.8 22.8z" />
        {wideBase}
      </>
    ),
    lines: 'M13 33.5h19M23.3 14.6c3.7 3.4 5 8.4 4.7 14.9',
    eye: true,
  },
  q: {
    shapes: (
      <>
        <path d="M13.2 33.5c1.3-2.3 1.4-4.8.7-7.2h17.2c-.7 2.4-.6 4.9.7 7.2z" />
        <path d="m13.9 26.3-5.6-12.9 6.5 5.7 1-9.2 4.3 8 2.4-9.5 2.4 9.5 4.3-8 1 9.2 6.5-5.7-5.6 12.9z" />
        <circle cx="7.9" cy="11.7" r="1.7" />
        <circle cx="15.5" cy="8.2" r="1.7" />
        <circle cx="22.5" cy="6.7" r="1.7" />
        <circle cx="29.5" cy="8.2" r="1.7" />
        <circle cx="37.1" cy="11.7" r="1.7" />
        {wideBase}
      </>
    ),
    lines: 'M13 33.5h19M15 26.3h15',
  },
  k: {
    shapes: (
      <>
        <path d="M22.5 3.9v7M19.6 6.4h5.8" />
        <path d="M13.2 33.5c1.3-2.2 1.4-4.4.7-6.5h17.2c-.7 2.1-.6 4.3.7 6.5z" />
        <path d="M13.9 27c-5.6-4.3-6-11.6-.2-13 4.3-1 7.6 2 8.8 6.7 1.2-4.7 4.5-7.7 8.8-6.7 5.8 1.4 5.4 8.7-.2 13z" />
        <path d="M22.5 20.7c-2.6-3.5-3.1-7.8 0-9.8 3.1 2 2.6 6.3 0 9.8z" />
        {wideBase}
      </>
    ),
    lines:
      'M13 33.5h19M15 27h15M22.5 20.7c-1.2-3.7-3.6-5.5-6.7-5.2M22.5 20.7c1.2-3.7 3.6-5.5 6.7-5.2',
  },
}

export function Piece({ type, color }: { type: PieceSymbol; color: Color }) {
  const { shapes, lines, eye } = DRAWINGS[type]
  return (
    <>
      <g className="piece-halo">{shapes}</g>
      <g className={color === 'w' ? 'piece-white' : 'piece-black'}>
        {shapes}
        <path className="piece-lines" d={lines} />
        {eye && <circle className="piece-eye" cx="17.3" cy="16.7" r="1.2" />}
      </g>
    </>
  )
}
