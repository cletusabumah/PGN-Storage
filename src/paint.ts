const DURATION = 1000
const STEPS = 40
const POINTS = 240

/** How far the paint has run at an angle, as a share of its average reach. */
function edge(angle: number, progress: number): number {
  // Whole numbers of waves, so that the outline closes. They drift, so that the edge keeps moving.
  return (
    1 +
    0.09 * Math.sin(3 * angle + 0.8 + progress) +
    0.06 * Math.sin(7 * angle + 2.1 - 1.4 * progress) +
    0.05 * Math.sin(13 * angle + 4.4 + 1.8 * progress)
  )
}

/** The outlines of a puddle of paint that starts at a point and ends up covering the whole page. */
export function paintOutlines(x: number, y: number, width: number, height: number): string[] {
  // Just far enough to cover the last spot at the very end, so that none of the time is lost.
  const border = Array.from({ length: 101 }, (_, i) => i / 100).flatMap((part) => [
    [part * width, 0],
    [part * width, height],
    [0, part * height],
    [width, part * height],
  ])
  const reach =
    1.01 *
    Math.max(
      ...border.map(
        ([left, top]) => Math.hypot(left - x, top - y) / edge(Math.atan2(top - y, left - x), 1),
      ),
    )

  return Array.from({ length: STEPS + 1 }, (_, step) => {
    const progress = step / STEPS
    const radius = reach * easeInOut(progress)
    const points = Array.from({ length: POINTS }, (_, i) => {
      const angle = (i / POINTS) * 2 * Math.PI
      const distance = radius * edge(angle, progress)
      const left = x + distance * Math.cos(angle)
      const top = y + distance * Math.sin(angle)
      return `${left.toFixed(1)}px ${top.toFixed(1)}px`
    })
    return `polygon(${points.join(',')})`
  })
}

function easeInOut(progress: number): number {
  return (1 - Math.cos(Math.PI * progress)) / 2
}

/** Applies a change to the page, and lets the new look spread over the old one from `source`. */
export function paintFrom(source: Element, change: () => void) {
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!document.startViewTransition || reduceMotion()) {
    change()
    return
  }

  const { left, top, width, height } = source.getBoundingClientRect()
  const clipPath = paintOutlines(left + width / 2, top + height / 2, innerWidth, innerHeight)
  // The browser takes a picture before and after the change, and shows the new one on top.
  document
    .startViewTransition(change)
    .ready.then(() =>
      document.documentElement.animate(
        { clipPath },
        { duration: DURATION, pseudoElement: '::view-transition-new(root)' },
      ),
    )
    .catch(() => {}) // skipped, for example in a hidden window: the change itself still happens
}
