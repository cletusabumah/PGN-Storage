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

/** Applies a change to the page, and lets the new look spread over the old one from the button. */
export function paintFromToggle(change: () => void) {
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!document.startViewTransition || reduceMotion()) {
    change()
    return
  }

  // The browser takes a picture before and after the change, and shows the new one on top.
  document
    .startViewTransition(change)
    .ready.then(spread)
    .catch(() => {}) // skipped, for example in a hidden window: the change itself still happens
}

function spread() {
  // On phones the pictures can include the space behind the address bar, so window coordinates may
  // not fit them. These are the places and sizes within the pictures themselves.
  const root = document.documentElement
  const page = getComputedStyle(root, '::view-transition-group(root)')
  const button = getComputedStyle(root, '::view-transition-group(theme-toggle)')
  const corner = new DOMMatrix(button.transform)
  const clipPath = paintOutlines(
    corner.e + parseFloat(button.width) / 2,
    corner.f + parseFloat(button.height) / 2,
    parseFloat(page.width),
    parseFloat(page.height),
  )
  root.animate({ clipPath }, { duration: DURATION, pseudoElement: '::view-transition-new(root)' })
}
