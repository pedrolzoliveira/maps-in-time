import type { MultiPolygon, Polygon, Position } from 'geojson'

export const RADIANS = Math.PI / 180
export const ringsOf = ({ type, coordinates }: Polygon | MultiPolygon): Position[][] =>
  type === 'Polygon' ? coordinates : coordinates.flat()

/** Area in square degrees at the equator. Holes run the other way, so they are subtracted. */
export function areaOf(geometry: Polygon | MultiPolygon): number {
  let sum = 0
  for (const ring of ringsOf(geometry)) {
    for (let i = 1; i < ring.length; i++) {
      const [[x1, y1], [x2, y2]] = [ring[i - 1], ring[i]]
      sum += ((x2 - x1) * (Math.sin(y1 * RADIANS) + Math.sin(y2 * RADIANS))) / 2 / RADIANS
    }
  }
  return Math.abs(sum)
}
