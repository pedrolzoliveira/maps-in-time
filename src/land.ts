import type { Feature, FeatureCollection, Geometry, Position } from 'geojson'
import { contains } from './history.ts'

/**
 * Land that crosses the 180° line jumps from one side of the map to the other, which draws as a band
 * across the world. This lets such a ring run past 180° instead.
 */
function unwrapRing(ring: Position[]): Position[] {
  let shift = 0
  return ring.map(([x, y], i) => {
    if (i > 0) {
      const jump = x - ring[i - 1][0]
      if (jump > 180) shift -= 360
      else if (jump < -180) shift += 360
    }
    return [x + shift, y]
  })
}

/** Whether an unwrapped ring ends a full turn from where it started. Only Antarctica does. */
const circlesPole = (ring: Position[]) => Math.abs(ring[ring.length - 1][0] - ring[0][0]) > 180

/** Closes a ring around a pole along the edges of the map, so the land reaches the bottom (or top) of it. */
function closeAtPole(ring: Position[]): Position[] {
  const start = ring.findIndex(([x], i) => i > 0 && Math.abs(x - ring[i - 1][0]) > 180)
  // The last point repeats the first one.
  const open = [...ring.slice(start, -1), ...ring.slice(0, start)]
  const first = open[0]
  const last = open[open.length - 1]
  const side = first[0] < 0 ? -180 : 180
  const pole = first[1] < 0 ? -90 : 90
  return [...open, [-side, last[1]], [-side, pole], [side, pole], [side, first[1]], first]
}

export function unwrapPolygon([ring, ...holes]: Position[][]): Position[][] {
  const outer = unwrapRing(ring)
  if (circlesPole(outer)) return [closeAtPole(ring), ...holes.filter((hole) => !circlesPole(unwrapRing(hole)))]
  const west = outer.reduce((min, [x]) => Math.min(min, x), Infinity)
  // A hole such as the Caspian Sea has to move with the land around it, or it tears the shape open.
  const moved = holes.map((hole) => {
    const inner = unwrapRing(hole)
    const holeWest = inner.reduce((min, [x]) => Math.min(min, x), Infinity)
    const shift = Math.ceil((west - holeWest) / 360) * 360
    return inner.map(([x, y]) => [x + shift, y])
  })
  return [outer, ...moved]
}

function unwrapGeometry(geometry: Geometry): Geometry {
  if (geometry.type === 'Polygon') return { ...geometry, coordinates: unwrapPolygon(geometry.coordinates) }
  if (geometry.type === 'MultiPolygon') return { ...geometry, coordinates: geometry.coordinates.map(unwrapPolygon) }
  return geometry
}

export function unwrapLand(land: Feature | FeatureCollection): FeatureCollection {
  const features = land.type === 'Feature' ? [land] : land.features
  return {
    type: 'FeatureCollection',
    features: features.map((item) => ({ ...item, geometry: unwrapGeometry(item.geometry) })),
  }
}

/** Whether a place is on land. Unwrapped land can run past 180° on either side. */
export const isOnLand = ({ features }: FeatureCollection, [lng, lat]: Position): boolean =>
  features.some(
    ({ geometry }) =>
      (geometry.type === 'Polygon' || geometry.type === 'MultiPolygon') &&
      [lng, lng - 360, lng + 360].some((x) => contains(geometry, [x, lat])),
  )
