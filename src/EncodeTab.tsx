import { useMemo, useState } from 'react'
import { encodeJob, formatPgn } from './codec'
import { countBytes, countPlies } from './counts'
import { Pane } from './Pane'
import { Replay } from './replay/Replay'
import { useTranscript } from './useTranscript'

export function EncodeTab({ active }: { active: boolean }) {
  const [text, setText] = useState('hello world!')
  const { transcript, error, progress } = useTranscript(text, encodeJob)
  const isBusy = progress !== null // and so the transcript is still the one for an earlier text
  const pgn = useMemo(() => (transcript?.text ? formatPgn(transcript.games) : ''), [transcript])

  return (
    <>
      <div className="panes">
        <Pane
          label="Text"
          value={text}
          onChange={setText}
          placeholder="Type or paste a message"
          note={transcript ? countBytes(transcript) : ''}
          isNoteStale={isBusy}
          error={error}
        />
        <Pane
          label="PGN"
          value={pgn}
          placeholder="The games appear here"
          copyLabel="Copy PGN"
          note={pgn && transcript ? countPlies(transcript) : ''}
          progress={progress}
        >
          <button type="button" disabled={isBusy || !pgn} onClick={() => download(pgn)}>
            Download PGN
          </button>
        </Pane>
      </div>
      <Replay transcript={transcript} isStale={isBusy} isActive={active} />
    </>
  )
}

function download(pgn: string) {
  const url = URL.createObjectURL(new Blob([pgn], { type: 'application/vnd.chess-pgn' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'message.pgn'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000) // some browsers read the file after the click
}
