import type { MultiPolygon, Polygon, Position } from 'geojson'
import type { Occupied } from './control.ts'
import { type State, wholeOf } from './empires.ts'
import { areaOf, RADIANS, ringsOf } from './geometry.ts'
import { contains } from './history.ts'
import { type Entry, toEntries } from './search.ts'
import type { Box } from './territories.ts'
import { yearAfter, yearBefore } from './timeline.ts'

/** Another state on the land. */
export interface Occupant {
  entry: Entry
  /** The part of the land it held, from 0 to 1. */
  share: number
  year: number
}

/** A state that held part of the land just before or just after another one. The year is next to the change. */
export interface Relative extends Occupant {
  /** The land that passed between the two as a part of the most land this state ever held, from 0 to 1. */
  ownShare: number
}

/** A state on the land in one year. */
export interface Holder {
  name: string
  share: number
  color: number
}

/** What came before and after a state or empire, on the land it held at its greatest extent, without land it only occupied. */
export interface Lineage {
  entry: Entry
  /** Positions in the data of its territories when it was largest. An empire has several. */
  land: number[]
  /** The first year when it was that large. */
  greatest: number
  before: Relative[]
  after: Relative[]
  /** Those that share enough land to be shown in the tree. Unlike the lists above, it has the small states of a large empire. */
  linked: { before: Relative[]; after: Relative[] }
  /** Every other state that held at least 1% of the land, in order of appearance. */
  everyone: Occupant[]
  /** The states on the land in a year, largest share first. */
  holders(year: number): Holder[]
}

interface Extent {
  year: number
  land: number[]
  /** In square degrees at the equator. */
  area: number
}

const CELLS = 20_000
/** Keeps the grid of a worldwide empire fine enough to find its small states. */
const LARGEST_STEP = 0.5
const SMALLEST_SHARE = 0.01
/**
 * The tree shows a state if the land that passed between the two is at least this part of either one's land.
 * Less than this is mostly slivers from simplified borders.
 */
const LINKED_SHARE = 0.01
/** How much larger a state's own land has to be in years with occupied land to count as its greatest extent. */
const OCCUPIED_MARGIN = 1.1
/** Land that was off the map for longer than this has no clear link to whoever held it before. */
const LONGEST_GAP = 100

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
  territories: State[],
  geometryOf: (index: number) => Polygon | MultiPolygon,
  boxAround: (indices: number[]) => Box,
  /** A point inside a territory. */
  placeIn: (index: number) => Position,
  occupied: Occupied['features'] = [],
): (name: string, year: number) => Lineage | undefined {
  const entries = toEntries(territories)
  /** The entries for the state in a territory and for the empire it was part of. Without an empire they are the same. */
  const partOf: Entry[] = []
  const wholes: Entry[] = []
  for (const entry of entries) {
    for (const index of entry.territories) {
      if (territories[index].name === entry.name) partOf[index] = entry
      if (wholeOf(territories[index]) === entry.name) wholes[index] = entry
    }
  }
  const known = new Map<Entry, Lineage>()

  /** The occupied parts of each territory. Usually none. */
  const occupiedIn = territories.map(({ name, from, to }) =>
    to >= 1900
      ? occupied.filter(({ properties: p }) => p.holder === name && p.from <= to && p.to >= from).map(({ geometry }) => geometry)
      : [],
  )
  const cellsOccupiedIn = (index: number, box: Box, step: number) =>
    new Set(occupiedIn[index].flatMap((geometry) => cellsIn(geometry, box, step)))

  /** The cells of a territory without the land it only occupied. */
  function ownCells(index: number, box: Box, step: number): number[] {
    const taken = cellsOccupiedIn(index, box, step)
    return cellsIn(geometryOf(index), box, step).filter((cell) => !taken.has(cell))
  }

  function holds(index: number, place: Position): boolean {
    const [west, south, east, north] = boxAround([index])
    const [lng, lat] = place
    return lng >= west && lng <= east && lat >= south && lat <= north && contains(geometryOf(index), place)
  }

  /** Finds the first year when an entry held the most land of its own, and its territories then. */
  function findGreatest({ name, territories: indices }: Entry): Extent {
    const lands = indices.map((index) => ({ index, ...territories[index], area: areaOf(geometryOf(index)) }))
    const taken = occupied
      .filter(({ properties: { holder, whole } }) => holder === name || whole === name)
      .map(({ geometry, properties: { from, to } }) => ({ from, to, area: areaOf(geometry) }))
    // Only a year when a territory starts or an occupation has ended can be the first one with the most land.
    const starts = [...lands.map(({ from }) => from), ...taken.map(({ to }) => yearAfter(to))]
    const years = [...new Set(starts)].sort((a, b) => a - b).map((year) => {
      const inYear = ({ from, to }: { from: number; to: number }) => from <= year && year <= to
      const total = (list: { area: number }[]) => list.reduce((sum, { area }) => sum + area, 0)
      const held = lands.filter(inYear)
      const occupiedArea = total(taken.filter(inYear))
      // The outline on the map can't leave occupied parts out, so years without them are preferred.
      const area = (total(held) - occupiedArea) / (occupiedArea ? OCCUPIED_MARGIN : 1)
      return { year, land: held.map(({ index }) => index), area }
    })
    return years.reduce((a, b) => (b.area > a.area ? b : a))
  }

  const extents = new Map<Entry, Extent>()
  function greatestOf(entry: Entry): Extent {
    let extent = extents.get(entry)
    if (!extent) extents.set(entry, (extent = findGreatest(entry)))
    return extent
  }

  function trace(entry: Entry): Lineage {
    const own = new Set(entry.territories)
    /** Counts another empire as one, unless this entry is a part of it. */
    const entryOf = (index: number) =>
      wholes[index].territories.some((other) => own.has(other)) ? partOf[index] : wholes[index]
    const { land, year: greatest } = greatestOf(entry)
    const box = boxAround(land)
    const [west, south, east, north] = box
    const step = Math.min(LARGEST_STEP, Math.sqrt(((east - west) * (north - south)) / CELLS))
    const width = Math.ceil((east - west) / step)
    const gridSize = width * Math.ceil((north - south) / step)

    // A state too small to have a cell of its own, such as Malta, gets one at a point inside it, after the grid's cells.
    const tiny: { place: Position; weight: number }[] = []
    const placed = new Set<Entry>()
    territories.forEach((_, index) => {
      const [w, s, e, n] = boxAround([index])
      if (w > east || e < west || s > north || n < south || e - w > 2 * step || n - s > 2 * step) return
      const state = partOf[index]
      if (placed.has(state) || cellsIn(geometryOf(index), box, step).length) return
      const place = placeIn(index)
      if (!land.some((part) => holds(part, place))) return
      placed.add(state)
      tiny.push({ place, weight: areaOf(geometryOf(index)) / step ** 2 })
    })
    const tinyIn = (index: number) => tiny.flatMap(({ place }, i) => (holds(index, place) ? [gridSize + i] : []))
    const weight = (cell: number) =>
      cell < gridSize ? Math.cos((south + (Math.floor(cell / width) + 0.5) * step) * RADIANS) : tiny[cell - gridSize].weight
    const landCells = new Set(land.flatMap((index) => [...ownCells(index, box, step), ...tinyIn(index)]))
    let total = 0
    for (const cell of landCells) total += weight(cell)

    const first = new Map<number, number>()
    const last = new Map<number, number>()
    for (const index of entry.territories) {
      const { from, to } = territories[index]
      for (const cell of [...ownCells(index, box, step), ...tinyIn(index)]) {
        first.set(cell, Math.min(first.get(cell) ?? Infinity, from))
        last.set(cell, Math.max(last.get(cell) ?? -Infinity, to))
      }
    }

    // For each cell, the territory closest in time on either side of the state's own years there.
    const previous = new Map<number, { index: number; year: number }>()
    const next = new Map<number, { index: number; year: number }>()
    const rows: (State & { entry: Entry; share: number })[] = []
    territories.forEach((territory, index) => {
      const [w, s, e, n] = boxAround([index])
      if (w > east || e < west || s > north || n < south) return
      const { from, to } = territory
      let held = 0
      const taken = cellsOccupiedIn(index, box, step)
      for (const cell of [...cellsIn(geometryOf(index), box, step), ...tinyIn(index)]) {
        if (!landCells.has(cell)) continue
        held += weight(cell)
        if (own.has(index) || taken.has(cell)) continue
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
      if (held) rows.push({ ...territory, entry: own.has(index) ? entry : entryOf(index), share: held / total })
    })

    const rank = (links: typeof previous): Relative[] => {
      const byState = new Map<Entry, Map<number, number>>()
      for (const [cell, { index, year }] of links) {
        const other = entryOf(index)
        const years = byState.get(other) ?? new Map<number, number>()
        byState.set(other, years.set(year, (years.get(year) ?? 0) + weight(cell) / total))
      }
      return [...byState]
        .map(([entry, years]) => {
          const share = [...years.values()].reduce((a, b) => a + b)
          return {
            entry,
            share,
            ownShare: Math.min(1, (share * total * step ** 2) / greatestOf(entry).area),
            year: [...years].reduce((a, b) => (b[1] > a[1] ? b : a))[0],
          }
        })
        .sort((a, b) => b.share - a.share)
    }

    /** The part of the land that each state or empire held in a year. The parts of an empire are added up. */
    const sharesIn = (year: number) => {
      const shares = new Map<Entry, Holder>()
      for (const { from, to, share, color, entry: holder } of rows) {
        if (year < from || year > to) continue
        const sum = (shares.get(holder)?.share ?? 0) + share
        shares.set(holder, { name: holder.name, share: Math.min(1, sum), color: color! })
      }
      return [...shares].filter(([, { share }]) => share >= SMALLEST_SHARE)
    }

    const everyone = new Map<Entry, Occupant>()
    for (const year of [...new Set(rows.map(({ from }) => from))].sort((a, b) => a - b)) {
      for (const [other, { share }] of sharesIn(year)) {
        const seen = everyone.get(other)
        if (other !== entry) everyone.set(other, { entry: other, share: Math.max(share, seen?.share ?? 0), year: seen?.year ?? year })
      }
    }

    const [before, after] = [rank(previous), rank(next)]
    const isLarge = ({ share }: Relative) => share >= SMALLEST_SHARE
    const isLinked = ({ share, ownShare }: Relative) => share >= LINKED_SHARE || ownShare >= LINKED_SHARE
    return {
      entry,
      land,
      greatest,
      before: before.filter(isLarge),
      after: after.filter(isLarge),
      linked: { before: before.filter(isLinked), after: after.filter(isLinked) },
      everyone: [...everyone.values()],
      holders: (year) => sharesIn(year).map(([, holder]) => holder).sort((a, b) => b.share - a.share),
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
