// @vitest-environment happy-dom
import { cleanup, configure, renderHook, waitFor } from '@testing-library/react'
import { useLayoutEffect } from 'react'
import { afterEach, expect, it } from 'vitest'
import { CodecError, encodeText } from '../src/codec'
import type { Job } from '../src/codec/job'
import type { Transcript } from '../src/codec/transcript'
import { useTranscript } from '../src/useTranscript'

configure({ asyncUtilTimeout: 20_000 }) // the usual second is too short for slow machines
afterEach(cleanup)

const first = encodeText('first')
const second = encodeText('second')
let duringReplacedJob = () => {}

/** Stand-ins for real jobs. Each one stops at a known point. */
const JOBS: Record<string, () => Job<Transcript>> = {
  *quick() {
    yield 1
    return first
  },
  *endless() {
    while (true) yield 0.5
  },
  *broken() {
    yield 0.1
    throw new CodecError('Something is wrong.')
  },
  *replaced() {
    const start = performance.now()
    while (performance.now() - start < 50) yield 0.1 // long enough to need more than one slice
    duringReplacedJob()
    return second
  },
}
const createJob = (input: string) => JOBS[input]()

/** Runs the hook, and records what it says every time that reaches the screen. */
function follow(firstInput: string) {
  const shown: { progress: number | null; error: string | null }[] = []
  const { result, rerender } = renderHook(
    ({ input }) => {
      const state = useTranscript(input, createJob)
      useLayoutEffect(() => {
        shown.push({ progress: state.progress, error: state.error })
      })
      return state
    },
    { initialProps: { input: firstInput } },
  )
  function change(input: string) {
    shown.length = 0
    rerender({ input })
  }
  return { shown, result, change }
}

it('starts every job at zero, not at the percentage of the job before', async () => {
  const { shown, result, change } = follow('endless')
  await waitFor(() => expect(result.current.progress).toBe(0.5))

  change('quick') // done before it has any progress of its own to report
  await waitFor(() => expect(result.current.progress).toBeNull())
  expect(shown.map(({ progress }) => progress)).toEqual([0, null])
})

it('drops an error as soon as the input changes', async () => {
  const { shown, result, change } = follow('broken')
  await waitFor(() => expect(result.current.error).toBe('Something is wrong.'))

  change('endless')
  await waitFor(() => expect(result.current.progress).toBe(0.5))
  expect(new Set(shown.map(({ error }) => error))).toEqual(new Set([null]))
})

it('keeps the earlier transcript until there is something to replace it', async () => {
  const { result, change } = follow('quick')
  await waitFor(() => expect(result.current).toMatchObject({ progress: null, transcript: first }))

  change('endless')
  await waitFor(() => expect(result.current).toMatchObject({ progress: 0.5, transcript: first }))

  change('broken')
  await waitFor(() => expect(result.current).toMatchObject({ progress: null, transcript: null }))
})

it('ignores a job that finishes after its input was replaced', async () => {
  const { result, change } = follow('quick')
  await waitFor(() => expect(result.current.transcript).toBe(first))

  duringReplacedJob = () => change('endless')
  change('replaced')
  await waitFor(() => expect(result.current.progress).toBe(0.5))
  expect(result.current).toMatchObject({ input: 'endless', transcript: first })
})
