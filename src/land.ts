import type { Feature, FeatureCollection, Geometry, Position } from 'geojson'

/**
 * Land that crosses the 180° line jumps from one side of the map to the other, which draws as a band
 * across the world. This lets such a ring run past 180° instead.
 */
export function unwrapRing(ring: Position[]): Position[] {
  let shift = 0
  const unwrapped = ring.map(([x, y], i) => {
    if (i > 0) {
      const jump = x - ring[i - 1][0]
      if (jump > 180) shift -= 360
      else if (jump < -180) shift += 360
    }
    return [x + shift, y]
  })
  // Antarctica circles the pole and never closes this way. It is already drawn correctly.
  return shift === 0 ? unwrapped : ring
}

function unwrapGeometry(geometry: Geometry): Geometry {
  if (geometry.type === 'Polygon') return { ...geometry, coordinates: geometry.coordinates.map(unwrapRing) }
  if (geometry.type === 'MultiPolygon')
    return { ...geometry, coordinates: geometry.coordinates.map((polygon) => polygon.map(unwrapRing)) }
  return geometry
}

export function unwrapLand(land: Feature | FeatureCollection): FeatureCollection {
  const features = land.type === 'Feature' ? [land] : land.features
  return {
    type: 'FeatureCollection',
    features: features.map((item) => ({ ...item, geometry: unwrapGeometry(item.geometry) })),
  }
}
