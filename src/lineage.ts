import type { Feature, MultiPolygon, Polygon, Position } from 'geojson'
import type { OccupationShape } from '../scripts/data/control.ts'
import type { Territory } from '../scripts/data/transform.ts'
import { type Entry, toEntries } from './search.ts'
import type { Box } from './territories.ts'
import { yearAfter, yearBefore } from './timeline.ts'

/** A state that held part of the land just before or just after another one. */
export interface Relative {
  entry: Entry
  /** The part of the land that passed between the two, from 0 to 1. */
  share: number
  /** The year when most of that land was with this state, next to the change. */
  year: number
}

/** A state on the land in one year. */
export interface Holder {
  name: string
  share: number
  color: number
}

/** What came before and after a state, on the land it held at its greatest extent, without land it only occupied. */
export interface Lineage {
  entry: Entry
  /** Position in the data of the state's largest territory. */
  land: number
  /** The first year of that territory. */
  greatest: number
  before: Relative[]
  after: Relative[]
  /** Every other state that held at least 1% of the land, in order of appearance. */
  everyone: Relative[]
  /** The states on the land in a year, largest share first. */
  holders(year: number): Holder[]
}

const CELLS = 20_000
const SMALLEST_SHARE = 0.01
/** How much larger a state's own land has to be in years with occupied land to count as its greatest extent. */
const OCCUPIED_MARGIN = 1.1
/** Land that was off the map for longer than this has no clear link to whoever held it before. */
const LONGEST_GAP = 100

const RADIANS = Math.PI / 180
const ringsOf = ({ type, coordinates }: Polygon | MultiPolygon): Position[][] =>
  type === 'Polygon' ? coordinates : coordinates.flat()

/** Area in square degrees at the equator. Holes run the other way, so they are subtracted. */
function areaOf(geometry: Polygon | MultiPolygon): number {
  let sum = 0
  for (const ring of ringsOf(geometry)) {
    for (let i = 1; i < ring.length; i++) {
      const [[x1, y1], [x2, y2]] = [ring[i - 1], ring[i]]
      sum += ((x2 - x1) * (Math.sin(y1 * RADIANS) + Math.sin(y2 * RADIANS))) / 2 / RADIANS
    }
  }
  return Math.abs(sum)
}

/** Lists the cells of a grid whose centers are inside a shape, one row at a time. */
function cellsIn(geometry: Polygon | MultiPolygon, [west, south, east, north]: Box, step: number): number[] {
  const width = Math.ceil((east - west) / step)
  const height = Math.ceil((north - south) / step)
  const crossings: number[][] = Array.from({ length: height }, () => [])
  for (const ring of ringsOf(geometry)) {
    for (let i = 1; i < ring.length; i++) {
      const [[x1, y1], [x2, y2]] = ring[i - 1][1] < ring[i][1] ? [ring[i - 1], ring[i]] : [ring[i], ring[i - 1]]
      for (let row = Math.max(0, Math.ceil((y1 - south) / step - 0.5)); row < height; row++) {
        const y = south + (row + 0.5) * step
        if (y >= y2) break
        crossings[row].push(x1 + ((x2 - x1) * (y - y1)) / (y2 - y1))
      }
    }
  }
  const cells: number[] = []
  crossings.forEach((xs, row) => {
    xs.sort((a, b) => a - b)
    for (let i = 0; i + 1 < xs.length; i += 2) {
      for (let column = Math.max(0, Math.ceil((xs[i] - west) / step - 0.5)); column < width; column++) {
        if (west + (column + 0.5) * step >= xs[i + 1]) break
        cells.push(row * width + column)
      }
    }
  })
  return cells
}

export function createLineages(
  territories: Territory[],
  geometryOf: (index: number) => Polygon | MultiPolygon,
  boxOf: (index: number) => Box,
  occupied: Feature<MultiPolygon, OccupationShape>[] = [],
): (name: string, year: number) => Lineage | undefined {
  const entries = toEntries(territories)
  const entryOf: Entry[] = []
  for (const entry of entries) for (const index of entry.territories) entryOf[index] = entry
  const known = new Map<Entry, Lineage>()

  /** The occupied parts of each territory. Usually none. */
  const occupiedIn = territories.map(({ name, from, to }) =>
    from >= 1900 || to >= 1900
      ? occupied.filter(({ properties: p }) => p.holder === name && p.from <= to && p.to >= from).map(({ geometry }) => geometry)
      : [],
  )
  /** The cells of a territory without the land it only occupied. */
  function ownCells(index: number, box: Box, step: number): number[] {
    const cells = cellsIn(geometryOf(index), box, step)
    if (!occupiedIn[index].length) return cells
    const taken = new Set(occupiedIn[index].flatMap((geometry) => cellsIn(geometry, box, step)))
    return cells.filter((cell) => !taken.has(cell))
  }

  function trace(entry: Entry): Lineage {
    // The outline on the map can't leave occupied parts out, so years without them are preferred.
    const land = entry.territories
      .map((index) => {
        const taken = occupiedIn[index].reduce((sum, geometry) => sum + areaOf(geometry), 0)
        const own = areaOf(geometryOf(index)) - taken
        return { index, area: taken ? own / OCCUPIED_MARGIN : own }
      })
      .reduce((a, b) => (b.area > a.area ? b : a)).index
    const box = boxOf(land)
    const [west, south, east, north] = box
    const step = Math.sqrt(((east - west) * (north - south)) / CELLS)
    const width = Math.ceil((east - west) / step)
    const weight = (cell: number) => Math.cos((south + (Math.floor(cell / width) + 0.5) * step) * RADIANS)
    const landCells = new Set(ownCells(land, box, step))
    let total = 0
    for (const cell of landCells) total += weight(cell)

    const first = new Map<number, number>()
    const last = new Map<number, number>()
    for (const index of entry.territories) {
      const { from, to } = territories[index]
      for (const cell of ownCells(index, box, step)) {
        first.set(cell, Math.min(first.get(cell) ?? Infinity, from))
        last.set(cell, Math.max(last.get(cell) ?? -Infinity, to))
      }
    }

    // For each cell, the territory closest in time on either side of the state's own years there.
    const previous = new Map<number, { index: number; year: number }>()
    const next = new Map<number, { index: number; year: number }>()
    const rows: (Territory & { entry: Entry; share: number })[] = []
    territories.forEach((territory, index) => {
      const [w, s, e, n] = boxOf(index)
      if (w > east || e < west || s > north || n < south) return
      const { from, to } = territory
      let held = 0
      const taken = occupiedIn[index].length
        ? new Set(occupiedIn[index].flatMap((geometry) => cellsIn(geometry, box, step)))
        : undefined
      for (const cell of cellsIn(geometryOf(index), box, step)) {
        if (!landCells.has(cell)) continue
        held += weight(cell)
        if (entryOf[index] === entry || taken?.has(cell)) continue
        const start = first.get(cell)!
        const end = last.get(cell)!
        // A state that the data shows on the same land all along neither came before nor after.
        if (from < start && to > end) continue
        if (from < start) {
          const year = Math.min(to, yearBefore(start))
          if (start - year <= LONGEST_GAP && year > (previous.get(cell)?.year ?? -Infinity)) previous.set(cell, { index, year })
        } else if (to > end) {
          const year = Math.max(from, yearAfter(end))
          if (year - end <= LONGEST_GAP && year < (next.get(cell)?.year ?? Infinity)) next.set(cell, { index, year })
        }
      }
      if (held) rows.push({ ...territory, entry: entryOf[index], share: held / total })
    })

    const rank = (links: typeof previous): Relative[] => {
      const byState = new Map<Entry, Map<number, number>>()
      for (const [cell, { index, year }] of links) {
        const years = byState.get(entryOf[index]) ?? new Map<number, number>()
        byState.set(entryOf[index], years.set(year, (years.get(year) ?? 0) + weight(cell) / total))
      }
      return [...byState]
        .map(([entry, years]) => ({
          entry,
          share: [...years.values()].reduce((a, b) => a + b),
          year: [...years].reduce((a, b) => (b[1] > a[1] ? b : a))[0],
        }))
        .filter(({ share }) => share >= SMALLEST_SHARE)
        .sort((a, b) => b.share - a.share)
    }

    const everyone = new Map<Entry, Relative>()
    for (const { entry: other, share, from } of rows) {
      if (other === entry || share < SMALLEST_SHARE) continue
      const seen = everyone.get(other)
      everyone.set(other, {
        entry: other,
        share: Math.max(share, seen?.share ?? 0),
        year: Math.min(from, seen?.year ?? Infinity),
      })
    }

    return {
      entry,
      land,
      greatest: territories[land].from,
      before: rank(previous),
      after: rank(next),
      everyone: [...everyone.values()].sort((a, b) => a.year - b.year),
      holders: (year) =>
        rows
          .filter(({ from, to, share }) => from <= year && year <= to && share >= SMALLEST_SHARE)
          .map(({ name, share, color }) => ({ name, share, color: color! }))
          .sort((a, b) => b.share - a.share),
    }
  }

  return (name, year) => {
    const distance = ({ from, to }: Entry) => Math.max(from - year, year - to, 0)
    const named = entries.filter((entry) => entry.name === name)
    if (!named.length) return
    // A name that returns after a long absence is another state, so the closest one is meant.
    const entry = named.reduce((a, b) => (distance(b) < distance(a) ? b : a))
    let lineage = known.get(entry)
    if (!lineage) known.set(entry, (lineage = trace(entry)))
    return lineage
  }
}
