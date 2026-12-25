import { useEffect, useState } from 'react'
import { CodecError } from './codec'
import { runInSlices, type Job } from './codec/job'
import type { Transcript } from './codec/transcript'

interface Outcome {
  /** The input that this outcome belongs to. */
  input: string | null
  transcript: Transcript | null
  error: string | null
}

/**
 * Encodes or decodes `input` every time it changes, without freezing the page on long messages.
 * `progress` runs from 0 to 1 while the outcome still belongs to an earlier input, and is null after.
 */
export function useTranscript(input: string, createJob: (input: string) => Job<Transcript>) {
  const [outcome, setOutcome] = useState<Outcome>({ input: null, transcript: null, error: null })
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    runInSlices(createJob(input), signal, setProgress).then(
      (transcript) => {
        if (!signal.aborted) setOutcome({ input, transcript, error: null })
      },
      (error: Error) => {
        if (signal.aborted) return
        if (!(error instanceof CodecError)) console.error(error)
        setOutcome({ input, transcript: null, error: error.message })
      },
    )
    return () => controller.abort()
  }, [input, createJob])

  return { ...outcome, progress: outcome.input === input ? null : progress }
}
