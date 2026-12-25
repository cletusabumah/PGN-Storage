import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { numberedMove, type Game, type Transcript } from '../codec/transcript'
import { count } from '../counts'
import { Board } from './Board'
import { Mapping } from './Mapping'
import { locate } from './position'
import { Score } from './Score'

const PLAY_INTERVAL_MS = 900
const NO_GAMES: Game[] = [{ plies: [], result: '*' }]

interface ReplayProps {
  transcript: Transcript | null
  /** Whether a newer transcript is on its way. */
  isStale: boolean
  /** Whether this replay is on screen, and so should react to the arrow keys. */
  isActive: boolean
}

/** Steps through every move of every game, showing how each one carries its bits. */
export const Replay = memo(function Replay({ transcript, isStale, isActive }: ReplayProps) {
  const games = transcript?.games ?? NO_GAMES
  const total = useMemo(() => games.reduce((sum, game) => sum + game.plies.length, 0), [games])

  // A step is the number of moves played so far, counted across all games.
  const [view, setView] = useState({ games: NO_GAMES, step: 0, animate: false })
  const [isPlaying, setIsPlaying] = useState(false)
  if (view.games !== games) {
    // Stay on the current move if the new games still have it. Otherwise show the first move.
    const { step } = view
    const isStillThere =
      step > 0 &&
      step <= total &&
      locate(games, step).ply?.after === locate(view.games, step).ply?.after
    setView({ games, step: isStillThere ? step : Math.min(1, total), animate: false })
    setIsPlaying(false)
  }
  const { step, animate } = view.games === games ? view : { step: 0, animate: false }

  const goTo = useCallback(
    (target: number) => {
      const next = Math.max(0, Math.min(target, total))
      setView((current) => ({
        ...current,
        step: next,
        animate: Math.abs(next - current.step) === 1,
      }))
    },
    [total],
  )

  useEffect(() => {
    if (!isPlaying || !isActive) return
    const timer = setTimeout(() => {
      goTo(step + 1)
      if (step + 1 >= total) setIsPlaying(false)
    }, PLAY_INTERVAL_MS)
    return () => clearTimeout(timer)
  }, [isPlaying, isActive, step, total, goTo])

  useEffect(() => {
    if (!isActive) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if ((event.target as Element).closest('input, textarea, select, [role="tab"]')) return
      if (event.key === 'ArrowLeft') goTo(step - 1)
      if (event.key === 'ArrowRight') goTo(step + 1)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isActive, step, goTo])

  const { gameIndex, game, played, ply } = locate(games, step)
  const before = step - played // moves in earlier games
  const selectMove = useCallback((next: number) => goTo(before + next), [before, goTo])
  const caption = ply ? numberedMove(played - 1, ply.san) : 'Starting position'

  function togglePlay() {
    if (total === 0) return
    if (!isPlaying && step === total) goTo(0)
    setIsPlaying(!isPlaying)
  }

  function goToGame(index: number) {
    goTo(games.slice(0, index).reduce((sum, earlier) => sum + earlier.plies.length, 1))
  }

  return (
    <div className="replay" data-stale={isStale || undefined} inert={isStale}>
      <div className="replay-board">
        <Board
          game={game}
          played={played}
          animate={animate}
          description={ply ? `Chess board after ${caption}` : 'Chess board, starting position'}
        />
        {/* aria-disabled rather than disabled, which would drop the keyboard focus at either end. */}
        <div className="replay-buttons">
          <button
            type="button"
            aria-label="Go to the start"
            aria-disabled={step === 0}
            onClick={() => goTo(0)}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2 2h2.5v12H2zM14 2v12L5.5 8z" />
            </svg>
          </button>
          <button type="button" aria-disabled={step === 0} onClick={() => goTo(step - 1)}>
            Back
          </button>
          <button type="button" aria-disabled={total === 0} onClick={togglePlay}>
            {isPlaying ? 'Pause' : 'Play'}
          </button>
          <button type="button" aria-disabled={step === total} onClick={() => goTo(step + 1)}>
            Forward
          </button>
          <button
            type="button"
            aria-label="Go to the end"
            aria-disabled={step === total}
            onClick={() => goTo(total)}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M14 2h-2.5v12H14zM2 2v12l8.5-6z" />
            </svg>
          </button>
        </div>
        <input
          type="range"
          aria-label="Step"
          aria-valuetext={caption}
          min={0}
          max={total}
          value={step}
          disabled={total === 0}
          onChange={(event) => goTo(event.target.valueAsNumber)}
        />
        <p className="replay-place">
          {total === 0
            ? 'No moves yet'
            : `Step ${step.toLocaleString('en')} of ${total.toLocaleString('en')}`}
          <span>The ← and → keys step too.</span>
        </p>
      </div>

      <div>
        {games.length > 1 && (
          <p className="replay-game">
            <label>
              Game{' '}
              <select value={gameIndex} onChange={(event) => goToGame(Number(event.target.value))}>
                {games.map(({ plies, result }, index) => (
                  <option key={index} value={index} disabled={plies.length === 0}>
                    {`${index + 1} (${count(plies.length, 'ply', 'plies')}, ${result})`}
                  </option>
                ))}
              </select>
            </label>{' '}
            of {games.length}
          </p>
        )}
        {total > 0 && transcript && (
          <Score game={game} text={transcript.text} played={played} onSelect={selectMove} />
        )}
        <Mapping
          ply={ply}
          plyIndex={played - 1}
          remark={ply && transcript ? remarkOn(transcript, gameIndex, played) : ''}
        />
      </div>
    </div>
  )
})

/** Points out a move that holds padding or that ends its game. */
function remarkOn({ games, bits, padding }: Transcript, gameIndex: number, played: number): string {
  const { plies, result } = games[gameIndex]
  const ply = plies[played - 1]
  const messageEnd = bits.length - padding
  const padded = Math.min(ply.bits.length, ply.offset + ply.bits.length - messageEnd)
  const remarks = []
  if (padded > 0) {
    remarks.push(
      `The message ran out here, so the last ${padded === 1 ? 'bit is' : `${padded} bits are`} zero padding.`,
    )
  }
  if (played === plies.length && result !== '*') {
    const next =
      gameIndex + 1 < games.length ? `, so the message goes on in game ${gameIndex + 2}` : ''
    remarks.push(`This move ends the game (${result})${next}.`)
  }
  return remarks.join(' ')
}
