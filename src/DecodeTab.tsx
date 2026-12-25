import { useState, type ChangeEvent } from 'react'
import { decodeJob } from './codec'
import { countBytes, countPlies } from './counts'
import { Pane } from './Pane'
import { Replay } from './replay/Replay'
import { useTranscript } from './useTranscript'

export function DecodeTab({ active }: { active: boolean }) {
  const [pgn, setPgn] = useState('')
  const { transcript, error, progress } = useTranscript(pgn, decodeJob)
  const isBusy = progress !== null // and so the transcript is still the one for an earlier PGN

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = '' // so that choosing the same file again still counts as a change
    if (file) setPgn(await file.text())
  }

  return (
    <>
      <div className="panes">
        <Pane
          label="PGN"
          value={pgn}
          onChange={setPgn}
          placeholder="Paste a PGN, such as 1. e4 Nh6"
          note={transcript ? countPlies(transcript) : ''}
          isNoteStale={isBusy}
          error={pgn.trim() ? error : null}
        >
          <label className="button">
            Upload PGN
            <input type="file" accept=".pgn,.txt" onChange={upload} />
          </label>
        </Pane>
        <Pane
          label="Text"
          value={transcript?.text ?? ''}
          placeholder={
            transcript && !isBusy ? 'These games hold an empty message' : 'The message appears here'
          }
          copyLabel="Copy text"
          note={transcript ? countBytes(transcript) : ''}
          progress={progress}
        />
      </div>
      <Replay transcript={transcript} isStale={isBusy} isActive={active} />
    </>
  )
}
