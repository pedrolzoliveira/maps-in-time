import type { MultiPolygon, Polygon, Position } from 'geojson'
import { belongsTo, type State } from './empires.ts'
import { FIRST_YEAR, LAST_YEAR, yearAfter, yearBefore } from './timeline.ts'

/** A run of years when one name held a place. It has no territories when the data has no state there. */
export interface Period {
  name?: string
  from: number
  to: number
  territories: State[]
}

const inRing = ([x, y]: Position, ring: Position[]) => {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

export function contains(geometry: Polygon | MultiPolygon, point: Position): boolean {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  return polygons.some(([outer, ...holes]) => inRing(point, outer) && !holes.some((hole) => inRing(point, hole)))
}

/** Where two states share a place in the data, leaves the shared years to the one with this name, or in this empire. */
export function prefer(name: string, territories: State[]): State[] {
  const preferred = territories.filter((territory) => belongsTo(name, territory))
  return territories.flatMap((territory) => {
    if (belongsTo(name, territory)) return [territory]
    return preferred.reduce(
      (left, { from, to }) =>
        left.flatMap((part) => {
          if (part.to < from || part.from > to) return [part]
          const before = { ...part, to: yearBefore(from) }
          const after = { ...part, from: yearAfter(to) }
          return [before, after].filter((rest) => rest.from <= rest.to)
        }),
      [territory],
    )
  })
}

/** For a place that no state in the data ever held. */
export const NO_STATE: Period[] = [{ from: FIRST_YEAR, to: LAST_YEAR, territories: [] }]

/** Joins the territories that covered one place into periods from the first year to the last, gaps included. */
export function toPeriods(territories: State[], nameOf = ({ name }: State) => name): Period[] {
  if (!territories.length) return []
  const periods: Period[] = []
  let year = FIRST_YEAR
  for (const territory of [...territories].sort((a, b) => a.from - b.from)) {
    const { from, to } = territory
    const name = nameOf(territory)
    if (from > year) periods.push({ from: year, to: yearBefore(from), territories: [] })
    const previous = periods.at(-1)
    if (previous?.name === name) {
      previous.to = Math.max(previous.to, to)
      previous.territories.push(territory)
    } else {
      periods.push({ name, from, to, territories: [territory] })
    }
    year = Math.max(year, yearAfter(to))
  }
  if (year <= LAST_YEAR) periods.push({ from: year, to: LAST_YEAR, territories: [] })
  return periods
}
