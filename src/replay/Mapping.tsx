import { DEFAULT_POSITION } from 'chess.js'
import { useMemo } from 'react'
import { numberedMove, type Ply } from '../codec/transcript'
import { listChoices } from './position'

interface MappingProps {
  /** The current move, or undefined at the starting position. */
  ply: Ply | undefined
  plyIndex: number
  /** Anything else worth knowing about this move. */
  remark: string
}

/** Explains one step: how many legal moves there were, and which bits each of them stands for. */
export function Mapping({ ply, plyIndex, remark }: MappingProps) {
  const position = ply?.before ?? DEFAULT_POSITION
  const choices = useMemo(() => listChoices(position), [position])
  const legal = choices.length
  const mapped = choices.filter((choice) => choice.bits !== null).length
  const bitsPerMove = Math.log2(mapped)
  const side = plyIndex % 2 === 0 ? 'White' : 'Black'

  return (
    <section className="mapping">
      <h2>{ply ? numberedMove(plyIndex, ply.san) : 'Starting position'}</h2>
      <p aria-live="polite">
        {ply ? `${side} had` : 'White has'}{' '}
        <strong>{legal === 1 ? '1 legal move' : `${legal} legal moves`}</strong>
        {bitsPerMove === 0 ? (
          ', so this one was forced and carries no bits.'
        ) : (
          <>
            . In descending UCI order, {mapped === legal ? 'all' : 'the first'}{' '}
            <strong>{mapped}</strong> carry{' '}
            <strong>{bitsPerMove === 1 ? '1 bit' : `${bitsPerMove} bits`}</strong> each
            {ply ? (
              <>
                , and <mark>{ply.bits}</mark> stands for {ply.uci}.
              </>
            ) : (
              '.'
            )}
          </>
        )}{' '}
        {remark}
      </p>
      <ol className="mapping-list" aria-label="Legal moves and their bits">
        {choices.map(({ uci, san, bits }) => (
          <li
            key={uci}
            aria-current={uci === ply?.uci ? 'true' : undefined}
            data-unused={bits === null || undefined}
          >
            <span>{uci}</span>
            <strong>{san}</strong>
            <span>{bits === null ? 'unused' : bits === '' ? 'no bits' : bits}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
