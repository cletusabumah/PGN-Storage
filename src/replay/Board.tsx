import { useId, useMemo } from 'react'
import type { Game } from '../codec/transcript'
import { Piece } from './Piece'
import { placePieces } from './position'

const SIZE = 45
const FILES = 'abcdefgh'
const RANKS = '87654321'

const x = (square: string) => FILES.indexOf(square[0]) * SIZE
const y = (square: string) => RANKS.indexOf(square[1]) * SIZE

interface BoardProps {
  game: Game
  /** How many moves of the game have been played. */
  played: number
  /** Slides the pieces to their new squares. Off when jumping to a distant move. */
  animate: boolean
  description: string
}

/** The position after `played` moves, drawn like a printed diagram with hatched dark squares. */
export function Board({ game, played, animate, description }: BoardProps) {
  const hatching = useId()
  const pieces = useMemo(() => placePieces(game.plies.slice(0, played)), [game, played])
  const lastMove = game.plies[played - 1]?.uci

  return (
    <svg className="board" viewBox="-20 -2 382 382" role="img" aria-label={description}>
      <pattern
        id={hatching}
        width="4"
        height="4"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <path className="board-hatching" d="M2 0v4" />
      </pattern>

      <rect className="board-paper" width={8 * SIZE} height={8 * SIZE} />
      {lastMove &&
        [lastMove.slice(0, 2), lastMove.slice(2, 4)].map((square) => (
          <rect
            key={square}
            className="board-marked"
            x={x(square)}
            y={y(square)}
            width={SIZE}
            height={SIZE}
          />
        ))}
      {[...RANKS].flatMap((rank, row) =>
        [...FILES].map((file, column) =>
          (row + column) % 2 === 1 ? (
            <rect
              key={file + rank}
              x={column * SIZE}
              y={row * SIZE}
              width={SIZE}
              height={SIZE}
              fill={`url(#${hatching})`}
            />
          ) : null,
        ),
      )}
      <rect className="board-frame" width={8 * SIZE} height={8 * SIZE} />

      <g className="board-coordinates">
        {[...FILES].map((file, column) => (
          <text key={file} x={(column + 0.5) * SIZE} y={8 * SIZE + 15}>
            {file}
          </text>
        ))}
        {[...RANKS].map((rank, row) => (
          <text key={rank} x={-11} y={(row + 0.5) * SIZE + 4}>
            {rank}
          </text>
        ))}
      </g>

      {pieces.map(({ id, square, type, color }) => (
        <g
          key={id}
          className={animate ? 'piece piece-sliding' : 'piece'}
          style={{ transform: `translate(${x(square)}px, ${y(square)}px)` }}
        >
          <Piece type={type} color={color} />
        </g>
      ))}
    </svg>
  )
}
