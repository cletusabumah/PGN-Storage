import { useEffect, useState } from 'react'
import { CodecError } from './codec'
import { runInSlices, type Job } from './codec/job'
import type { Transcript } from './codec/transcript'

interface State {
  input: string
  /** From 0 to 1 while `input` is being worked on, and null once that is done. */
  progress: number | null
  /** What is wrong with `input`, if anything. */
  error: string | null
  /** The result for `input`. While `progress` is not null, it is still the one for an earlier input. */
  transcript: Transcript | null
}

/** Encodes or decodes `input` every time it changes, without freezing the page on long messages. */
export function useTranscript(input: string, createJob: (input: string) => Job<Transcript>) {
  const [state, setState] = useState<State>({ input, progress: 0, error: null, transcript: null })
  if (state.input !== input) {
    // Reset while rendering, so an old error or percentage never appears next to a new input.
    setState({ ...state, input, progress: 0, error: null })
  }

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    // An old job can still report between the render with a new input and the abort below.
    const update = (change: Partial<State>) =>
      setState((current) => (current.input === input ? { ...current, ...change } : current))

    runInSlices(createJob(input), signal, (progress) => update({ progress })).then(
      (transcript) => update({ progress: null, transcript }),
      (error: Error) => {
        if (signal.aborted) return
        if (!(error instanceof CodecError)) console.error(error)
        update({ progress: null, error: error.message, transcript: null })
      },
    )
    return () => controller.abort()
  }, [input, createJob])

  return state
}
