import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import type { Game, Ply } from '../codec/transcript'
import { glossGame, type Run } from './gloss'

interface ScoreProps {
  game: Game
  text: string
  /** How many moves of this game have been played. The last of them is the current one. */
  played: number
  /** Called with the number of moves to have played, counted within this game. */
  onSelect: (played: number) => void
}

/** The moves of a game, with the bits each one carries and the characters those bits spell. */
export function Score({ game, text, played, onSelect }: ScoreProps) {
  const list = useRef<HTMLOListElement>(null)
  const gloss = useMemo(() => glossGame(game, text), [game, text])
  const current = Math.max(played - 1, 0)

  useLayoutEffect(() => {
    const item = list.current?.children[current]
    if (!list.current || !(item instanceof HTMLElement)) return
    // Scrolls the list alone. scrollIntoView would also move the page when the list is off screen.
    const { scrollTop, clientHeight } = list.current
    if (
      item.offsetTop < scrollTop ||
      item.offsetTop + item.offsetHeight > scrollTop + clientHeight
    ) {
      list.current.scrollTop = item.offsetTop
    }
    if (list.current.contains(document.activeElement)) {
      item.querySelector('button')?.focus({ preventScroll: true })
    }
  }, [game, current])

  return (
    <ol className="score" ref={list} aria-label="Moves and their bits">
      {game.plies.map((ply, index) => (
        <Move
          key={index}
          ply={ply}
          index={index}
          runs={gloss[index]}
          isCurrent={index === played - 1}
          isTabStop={index === current}
          onSelect={onSelect}
        />
      ))}
    </ol>
  )
}

interface MoveProps {
  ply: Ply
  index: number
  runs: Run[]
  isCurrent: boolean
  /** Only one move can be reached with Tab. The arrow keys lead to the others. */
  isTabStop: boolean
  onSelect: (played: number) => void
}

const Move = memo(function Move({ ply, index, runs, isCurrent, isTabStop, onSelect }: MoveProps) {
  const isForced = ply.legalMoves === 1
  return (
    <li>
      {index % 2 === 0 && <span className="score-number">{index / 2 + 1}.</span>}
      <button
        type="button"
        className="score-move"
        tabIndex={isTabStop ? 0 : -1}
        aria-current={isCurrent ? 'step' : undefined}
        aria-label={`${ply.san}, ${isForced ? 'forced' : `bits ${ply.bits}`}`}
        onClick={() => onSelect(index + 1)}
      >
        <span className="score-san">{ply.san}</span>
        <span className="score-bits">
          {isForced && <i>forced</i>}
          {runs.map((run, i) => (
            <span
              key={i}
              className="score-run"
              data-label={run.label}
              data-continues={run.continues || undefined}
              data-padding={run.isPadding || undefined}
            >
              {run.bits}
            </span>
          ))}
        </span>
      </button>
    </li>
  )
})
