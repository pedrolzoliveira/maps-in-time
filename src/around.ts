import type { Position } from 'geojson'
import { RADIANS } from './geometry.ts'

/** Cells of half a degree, from the north-west corner of the world. */
export const [COLUMNS, ROWS] = [720, 360]
const SIZE = 360 / COLUMNS
const EARTH_RADIUS = 6371

/** How far around a place people can be counted, in km. */
export const REACHES = [100, 250, 500, 1000]

/** One byte holds up to this many people. Each step is about 8% more, which is far finer than the estimates. */
const MOST = 1e8
const STEPS = 254
export const toByte = (people: number) => (people < 1 ? 0 : 1 + Math.round((Math.min(1, Math.log(people) / Math.log(MOST))) * STEPS))
export const fromByte = (byte: number) => (byte ? MOST ** ((byte - 1) / STEPS) : 0)

/** Reads the cells of a year, which are kept compressed. */
export async function unpack(packed: BlobPart): Promise<Uint8Array> {
  const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** The angle between two places as seen from the middle of the earth, as its cosine. */
const cosBetween = (sinA: number, cosA: number, latB: number, apart: number) =>
  sinA * Math.sin(latB) + cosA * Math.cos(latB) * Math.cos(apart)

/** How many points in each direction show how much of a cell is inside the circle. */
const POINTS = 6

/** Counts the people within a distance of a place, in km. */
export function countAround(cells: Uint8Array, [lng, lat]: Position, reach: number): number {
  const least = Math.cos(reach / EARTH_RADIUS)
  const [sin, cos] = [Math.sin(lat * RADIANS), Math.cos(lat * RADIANS)]
  const degrees = reach / EARTH_RADIUS / RADIANS
  const [top, bottom] = [lat + degrees, lat - degrees].map((edge) => Math.min(ROWS - 1, Math.max(0, Math.floor((90 - edge) / SIZE))))
  let total = 0
  for (let row = top; row <= bottom; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const people = fromByte(cells[row * COLUMNS + column])
      if (!people) continue
      let inside = 0
      for (let i = 0; i < POINTS; i++) {
        const y = (90 - (row + (i + 0.5) / POINTS) * SIZE) * RADIANS
        for (let j = 0; j < POINTS; j++) {
          const x = ((column + (j + 0.5) / POINTS) * SIZE - 180 - lng) * RADIANS
          if (cosBetween(sin, cos, y, x) >= least) inside++
        }
      }
      total += (people * inside) / POINTS ** 2
    }
  }
  return total
}

/** The line around everything within a distance of a place, in km. It can go past the 180° line. */
export function circleAround([lng, lat]: Position, reach: number): Position[] {
  const far = reach / EARTH_RADIUS
  const [sin, cos] = [Math.sin(lat * RADIANS), Math.cos(lat * RADIANS)]
  return Array.from({ length: 73 }, (_, i) => {
    const bearing = i * 5 * RADIANS
    const y = Math.asin(sin * Math.cos(far) + cos * Math.sin(far) * Math.cos(bearing))
    const x = Math.atan2(Math.sin(bearing) * Math.sin(far) * cos, Math.cos(far) - sin * Math.sin(y))
    return [lng + x / RADIANS, y / RADIANS]
  })
}
