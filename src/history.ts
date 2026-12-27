import type { MultiPolygon, Polygon, Position } from 'geojson'
import type { Territory } from '../scripts/data/transform.ts'
import { FIRST_YEAR, LAST_YEAR, yearAfter, yearBefore } from './timeline.ts'

/** A run of years when one name held a place. It has no territories when the data has no state there. */
export interface Period {
  name?: string
  from: number
  to: number
  territories: Territory[]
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

/** Joins the territories that covered one place into periods from the first year to the last, gaps included. */
export function toPeriods(territories: Territory[]): Period[] {
  if (!territories.length) return []
  const periods: Period[] = []
  let year = FIRST_YEAR
  for (const territory of [...territories].sort((a, b) => a.from - b.from)) {
    const { name, from, to } = territory
    if (from > year) periods.push({ from: year, to: yearBefore(from), territories: [] })
    const previous = periods.at(-1)
    if (previous?.name === name) {
      previous.to = to
      previous.territories.push(territory)
    } else {
      periods.push({ name, from, to, territories: [territory] })
    }
    year = yearAfter(to)
  }
  if (year <= LAST_YEAR) periods.push({ from: year, to: LAST_YEAR, territories: [] })
  return periods
}

export const wikipediaUrl = (page: string) =>
  // One row holds an address on another Wikipedia instead of a page title.
  page.includes('wikipedia.org/')
    ? `https://${page}`
    : `https://en.wikipedia.org/wiki/${encodeURIComponent(page.replaceAll(' ', '_'))}`
