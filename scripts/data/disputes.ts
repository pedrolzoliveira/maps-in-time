import { readFileSync } from 'node:fs'
import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from 'geojson'
import { difference, type Geom, intersection, union } from 'polyclip-ts'
import { feature } from 'topojson-client'
import { DISPUTES, type Dispute } from '../../data/disputes.ts'
import type { Territory } from './transform.ts'

type Shape = Feature<Polygon | MultiPolygon, Territory>

const box = (west: number, south: number, east: number, north: number): Geom => [
  [[west, south], [east, south], [east, north], [west, north], [west, south]],
]

/** Clipping leaves specks where two borders almost match. */
function withoutSpecks(polygons: Position[][][]): Position[][][] {
  const size = ([ring]: Position[][]) => {
    const [xs, ys] = [ring.map(([x]) => x), ring.map(([, y]) => y)]
    return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys))
  }
  const largest = Math.max(...polygons.map(size))
  return polygons.filter((polygon) => size(polygon) > largest / 200)
}

/**
 * Most outlines come from the border data itself: land that changed hands between two years. That way
 * they line up with the borders on the map.
 */
export function disputeOutlines(shapes: Shape[]): FeatureCollection<MultiPolygon, Dispute> {
  const held = (name: string, year: number): Geom => {
    const found = shapes.filter(({ properties: { name: n, from, to } }) => n === name && from <= year && year <= to)
    if (!found.length) throw new Error(`No territory named ${name} in ${year}`)
    const [first, ...rest] = found.map(({ geometry }) => geometry.coordinates as Geom)
    return union(first, ...rest)
  }

  const CHINA = "People's Republic of China"
  const aksaiChin = intersection(difference(held(CHINA, 1963), held(CHINA, 1962)), box(76, 32, 81, 37))
  const outlines: Record<keyof typeof DISPUTES, Geom> = {
    crimea: intersection(held('Ukraine', 2013), held('Russian Federation', 2014)),
    kashmir: union(held('Kashmir and Jammu', 1947), aksaiChin),
    westBank: intersection(held('Kingdom of Jordan', 1966), held('State of Israel', 1967)),
    gaza: gazaStrip(),
    golan: intersection(held('Syrian Arab Republic', 1966), held('State of Israel', 1967)),
    westernSahara: intersection(held('Francoist Spain', 1975), box(-20, 20, -8, 27.7)),
    taiwan: held('Republic of China', 2024),
  }

  return {
    type: 'FeatureCollection',
    features: Object.entries(DISPUTES).map(([key, dispute]) => ({
      type: 'Feature',
      properties: dispute,
      geometry: {
        type: 'MultiPolygon',
        coordinates: withoutSpecks(union(outlines[key as keyof typeof DISPUTES]) as Position[][][]),
      },
    })),
  }
}

/** The border data only draws part of Gaza, so its outline comes from Natural Earth. */
function gazaStrip(): Geom {
  const world = JSON.parse(readFileSync('node_modules/world-atlas/countries-10m.json', 'utf8'))
  const { features } = feature(world, world.objects.countries) as unknown as FeatureCollection<MultiPolygon>
  const palestine = features.find(({ properties }) => properties!.name === 'Palestine')!
  const gaza = palestine.geometry.coordinates.find(([ring]) => ring.every(([lng]) => lng < 34.7))!
  return [gaza] as Geom
}
