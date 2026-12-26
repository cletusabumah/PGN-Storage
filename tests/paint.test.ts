import { expect, it } from 'vitest'
import { paintOutlines } from '../src/paint'

it.each([
  ['a desktop window', 960, 68, 1280, 900],
  ['a phone', 355, 39, 390, 844],
])('spreads paint from the button until it just covers %s', (_, x, y, width, height) => {
  const outlines = paintOutlines(x, y, width, height).map((outline) =>
    [...outline.matchAll(/(-?[\d.]+)px (-?[\d.]+)px/g)].map(([, left, top]) => [
      Number(left) - x,
      Number(top) - y,
    ]),
  )
  const corners = [0, width].flatMap((left) => [0, height].map((top) => [left - x, top - y]))
  const isCovered = (outline: number[][], [left, top]: number[]) => {
    const turn = 2 * Math.PI
    const angle = (Math.atan2(top, left) + turn) % turn
    const point = outline[Math.round((angle / turn) * outline.length) % outline.length]
    return Math.hypot(point[0], point[1]) >= Math.hypot(left, top)
  }

  expect(outlines[0].every(([left, top]) => Math.hypot(left, top) < 0.1)).toBe(true)
  expect(corners.every((corner) => isCovered(outlines.at(-1)!, corner))).toBe(true)
  const late = outlines[Math.round(outlines.length * 0.85)]
  expect(corners.every((corner) => isCovered(late, corner))).toBe(false)
})
