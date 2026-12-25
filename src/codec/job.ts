/**
 * Work that can pause between moves. It yields its progress from 0 to 1 and returns its result, so
 * one implementation can either run straight through or share the browser's main thread.
 */
export type Job<T> = Generator<number, T, void>

export function runToEnd<T>(job: Job<T>): T {
  for (;;) {
    const step = job.next()
    if (step.done) return step.value
  }
}

/** Runs a job in short slices so that the page stays responsive. Rejects once `signal` aborts. */
export async function runInSlices<T>(
  job: Job<T>,
  signal: AbortSignal,
  onProgress: (progress: number) => void,
  sliceMs = 12,
): Promise<T> {
  for (;;) {
    const sliceEnd = performance.now() + sliceMs
    let progress = 0
    do {
      const step = job.next()
      if (step.done) return step.value
      progress = step.value
    } while (performance.now() < sliceEnd)

    onProgress(progress)
    await nextTask()
    signal.throwIfAborted()
  }
}

/** Lets the browser draw and handle input. Unlike a timer, this is not slowed down in background tabs. */
function nextTask(): Promise<void> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => {
      port1.close()
      resolve()
    }
    port2.postMessage(null)
  })
}
