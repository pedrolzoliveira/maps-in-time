import type { MultiPolygon, Polygon } from 'geojson'
import { ringsOf } from '../../src/geometry.ts'

/** The size of the population grid: cells of 5 arc minutes, from the north-west corner of the world. */
export const [WIDTH, HEIGHT] = [4320, 2160]
/** How many lines cut through each row of cells to measure how much of a cell a shape covers. */
const LINES = 4

/** Where lines from west to east run through a shape: the number of the line, then where it enters and leaves, in cells. */
export type Spans = Float32Array

export function spansOf(geometry: Polygon | MultiPolygon): Spans {
  const crossings = new Map<number, number[]>()
  for (const ring of ringsOf(geometry)) {
    for (let i = 1; i < ring.length; i++) {
      const [[x1, y1], [x2, y2]] = [ring[i - 1], ring[i]].map(([lng, lat]) => [
        ((lng + 180) / 360) * WIDTH,
        ((90 - lat) / 180) * HEIGHT * LINES - 0.5,
      ])
      const [top, bottom] = y1 < y2 ? [y1, y2] : [y2, y1]
      for (let line = Math.max(0, Math.ceil(top)); line < bottom && line < HEIGHT * LINES; line++) {
        const x = x1 + ((line - y1) / (y2 - y1)) * (x2 - x1)
        const known = crossings.get(line)
        if (known) known.push(x)
        else crossings.set(line, [x])
      }
    }
  }
  const spans: number[] = []
  for (const [line, xs] of crossings) {
    xs.sort((a, b) => a - b)
    for (let i = 1; i < xs.length; i += 2) spans.push(line, clamp(xs[i - 1]), clamp(xs[i]))
  }
  return Float32Array.from(spans)
}
const clamp = (x: number) => Math.min(WIDTH, Math.max(0, x))

/** Raises how much of each cell is covered to what these shapes cover together. They must not overlap. */
export function addCover(cover: Float32Array, shapes: Spans[]) {
  const own = new Float32Array(cover.length)
  for (const spans of shapes) {
    for (let i = 0; i < spans.length; i += 3) {
      const row = Math.floor(spans[i] / LINES) * WIDTH
      const [from, to] = [spans[i + 1], spans[i + 2]]
      for (let x = Math.floor(from); x < to; x++) own[row + x] += (Math.min(to, x + 1) - Math.max(from, x)) / LINES
    }
  }
  for (let i = 0; i < cover.length; i++) cover[i] = Math.max(cover[i], Math.min(1, own[i]))
}

/** The least part of a cell that has to be land for its people to be counted there. */
const ENOUGH = 0.25
/** How far to look for land, in cells. */
const REACH = 3

/**
 * For each cell, the cell where its people are counted. A coast is drawn less exactly than the grid, so the people of a
 * cell that is mostly sea move to the closest cell with land. Those of an island that is not drawn stay where they are.
 */
export function moveAshore(cover: Float32Array): Int32Array {
  const target = Int32Array.from(cover, (_, i) => i)
  for (let row = 0; row < HEIGHT; row++) {
    for (let x = 0; x < WIDTH; x++) {
      const cell = row * WIDTH + x
      if (cover[cell] >= ENOUGH) continue
      let closest = Infinity
      for (let dy = -REACH; dy <= REACH; dy++) {
        if (row + dy < 0 || row + dy >= HEIGHT) continue
        for (let dx = -REACH; dx <= REACH; dx++) {
          const other = (row + dy) * WIDTH + ((x + dx + WIDTH) % WIDTH)
          const distance = dx * dx + dy * dy
          if (distance >= closest || cover[other] < ENOUGH) continue
          closest = distance
          target[cell] = other
        }
      }
    }
  }
  return target
}

/** Counts the people of a grid inside shapes. People are spread evenly over the land of their cell. */
export function createCounter(people: ArrayLike<number>, cover: Float32Array, target: Int32Array) {
  const ashore = new Float64Array(people.length)
  for (let i = 0; i < people.length; i++) if (people[i] > 0) ashore[target[i]] += people[i]
  // Sums from the west edge, so that a line of any length takes two lookups.
  const sums = new Float64Array(HEIGHT * (WIDTH + 1))
  for (let row = 0; row < HEIGHT; row++) {
    for (let x = 0; x < WIDTH; x++) {
      const cell = row * WIDTH + x
      sums[row * (WIDTH + 1) + x + 1] = sums[row * (WIDTH + 1) + x] + (cover[cell] ? ashore[cell] / cover[cell] : 0)
    }
  }
  const upTo = (row: number, x: number) => {
    const at = row * (WIDTH + 1) + Math.floor(x)
    return sums[at] + (x % 1 ? (x % 1) * (sums[at + 1] - sums[at]) : 0)
  }
  return (spans: Spans) => {
    let total = 0
    for (let i = 0; i < spans.length; i += 3) {
      const row = Math.floor(spans[i] / LINES)
      total += upTo(row, spans[i + 2]) - upTo(row, spans[i + 1])
    }
    return total / LINES
  }
}
