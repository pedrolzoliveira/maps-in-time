import type { Feature, FeatureCollection, MultiPolygon, Point, Polygon, Position } from 'geojson'
import polylabel from 'polylabel'
import { feature } from 'topojson-client'
import type { MultiPolygon as TopoMultiPolygon, Polygon as TopoPolygon, Topology } from 'topojson-specification'
import type { Territory } from '../scripts/data/transform.ts'
import { PALETTE } from './palette.ts'

type TerritoryShape = (TopoPolygon<Territory> | TopoMultiPolygon<Territory>) & { properties: Territory }
export type TerritoryTopology = Topology<{ territories: { type: 'GeometryCollection'; geometries: TerritoryShape[] } }>

type Border = Feature<Polygon | MultiPolygon, { name: string; color: string }>
type Label = Feature<Point, { name: string; size: number }>

export interface Snapshot {
  borders: FeatureCollection<Polygon | MultiPolygon, Border['properties']>
  labels: FeatureCollection<Point, Label['properties']>
}

/** Twice the area of a ring in square degrees, corrected for how a degree narrows towards the poles. */
function ringSize(ring: Position[]): number {
  let sum = 0
  for (let i = 1; i < ring.length; i++) sum += ring[i - 1][0] * ring[i][1] - ring[i][0] * ring[i - 1][1]
  return Math.abs(sum) * Math.cos((ring[0][1] * Math.PI) / 180)
}

/** Puts the name inside the largest piece of a territory. */
function labelFor({ geometry, properties: { name } }: Border): Label {
  const pieces = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  const largest = pieces.reduce((a, b) => (ringSize(b[0]) > ringSize(a[0]) ? b : a))
  const [x, y] = polylabel(largest, 0.5)
  return {
    type: 'Feature',
    properties: { name, size: ringSize(largest[0]) },
    geometry: { type: 'Point', coordinates: [x, y] },
  }
}

/** Returns a function that gives the borders and names for a year. */
export function snapshots(topology: TerritoryTopology): (year: number) => Snapshot {
  const { geometries } = topology.objects.territories
  // Decoding all 11,504 shapes up front would be slow, so each is decoded when first shown.
  const decoded = new Map<number, { border: Border; label: Label }>()

  const decode = (index: number) => {
    let entry = decoded.get(index)
    if (!entry) {
      const { geometry, properties } = feature(topology, geometries[index]) as Feature<Polygon | MultiPolygon, Territory>
      const border: Border = {
        type: 'Feature',
        properties: { name: properties.name, color: PALETTE[properties.color!] },
        geometry,
      }
      entry = { border, label: labelFor(border) }
      decoded.set(index, entry)
    }
    return entry
  }

  return (year) => {
    const shown = geometries.flatMap(({ properties }, index) =>
      properties.from <= year && year <= properties.to ? [decode(index)] : [],
    )
    return {
      borders: { type: 'FeatureCollection', features: shown.map(({ border }) => border) },
      labels: { type: 'FeatureCollection', features: shown.map(({ label }) => label) },
    }
  }
}
