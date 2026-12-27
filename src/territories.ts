import type { Feature, FeatureCollection, MultiPolygon, Point, Polygon, Position } from 'geojson'
import polylabel from 'polylabel'
import { feature } from 'topojson-client'
import type { MultiPolygon as TopoMultiPolygon, Polygon as TopoPolygon, Topology } from 'topojson-specification'
import type { Territory } from '../scripts/data/transform.ts'
import { contains, type Period, prefer, toPeriods } from './history.ts'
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

function largestPiece(geometry: Polygon | MultiPolygon): Position[][] {
  const pieces = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  return pieces.reduce((a, b) => (ringSize(b[0]) > ringSize(a[0]) ? b : a))
}

/** Puts the name inside the largest piece of a territory, unless it has a spot of its own. */
export function labelFor(
  { geometry, properties: { name } }: Feature<Polygon | MultiPolygon, { name: string }>,
  spot?: [number, number],
): Label {
  const largest = largestPiece(geometry)
  const [x, y] = spot ?? polylabel(largest, 0.5)
  return {
    type: 'Feature',
    properties: { name, size: ringSize(largest[0]) },
    geometry: { type: 'Point', coordinates: [x, y] },
  }
}

export type Box = [west: number, south: number, east: number, north: number]

/** The box around each shape, without decoding the shapes. */
function boxes({ arcs, transform }: TerritoryTopology, geometries: TerritoryShape[]): Box[] {
  const { scale, translate } = transform!
  const extend = (box: Box, [west, south, east, north]: Box): Box => [
    Math.min(box[0], west), Math.min(box[1], south), Math.max(box[2], east), Math.max(box[3], north),
  ]
  const nothing: Box = [Infinity, Infinity, -Infinity, -Infinity]
  const arcBoxes = arcs.map((arc) => {
    // Each point is stored as the difference from the one before it.
    let [x, y] = [0, 0]
    let box = nothing
    for (const [dx, dy] of arc) {
      x += dx
      y += dy
      const [lng, lat] = [x * scale[0] + translate[0], y * scale[1] + translate[1]]
      box = extend(box, [lng, lat, lng, lat])
    }
    return box
  })
  return geometries.map(({ arcs }) =>
    (arcs.flat(2) as number[]).reduce<Box>((box, arc) => extend(box, arcBoxes[arc < 0 ? ~arc : arc]), nothing),
  )
}

export interface Atlas {
  /** The borders and names in a year. */
  at(year: number): Snapshot
  /** Everyone who held a place, in order. Empty where no state is ever recorded, such as at sea.
   * Where the data gives a year to two states, it shows the one with the given name. */
  historyAt(place: Position, name?: string): Period[]
  /** The runs of years when a state is on the map, in order. Empty if the name is unknown. */
  historyOf(name: string): Period[]
  /** A point inside the largest piece of a territory, and the box around that piece. */
  locate(index: number): { place: [number, number]; box: Box }
  geometryOf(index: number): Polygon | MultiPolygon
  /** The box around a whole territory. */
  boxOf(index: number): Box
}

export function atlas(topology: TerritoryTopology): Atlas {
  const { geometries } = topology.objects.territories
  // Decoding all 11,504 shapes up front would be slow, so each is decoded when first shown.
  const decoded = new Map<number, Border>()
  const labels = new Map<number, Label>()

  const decode = (index: number) => {
    let border = decoded.get(index)
    if (!border) {
      const { geometry, properties } = feature(topology, geometries[index]) as Feature<Polygon | MultiPolygon, Territory>
      border = {
        type: 'Feature',
        properties: { name: properties.name, color: PALETTE[properties.color!] },
        geometry,
      }
      decoded.set(index, border)
    }
    return border
  }

  const geometryOf = (index: number) => decode(index).geometry

  // Placing a name takes longer than decoding, and only the shapes on the map need one.
  const labelOf = (index: number) => {
    let label = labels.get(index)
    if (!label) labels.set(index, (label = labelFor(decode(index), geometries[index].properties.label)))
    return label
  }

  let shapeBoxes: Box[] | undefined
  const boxOf = (index: number) => (shapeBoxes ??= boxes(topology, geometries))[index]

  const historyAt = (place: Position, name?: string) => {
    const [lng, lat] = place
    const holders = geometries.filter((_, index) => {
      const [west, south, east, north] = boxOf(index)
      if (lng < west || lng > east || lat < south || lat > north) return false
      return contains(geometryOf(index), place)
    })
    const territories = holders.map(({ properties }) => properties)
    return toPeriods(name ? prefer(name, territories) : territories)
  }

  const at = (year: number): Snapshot => {
    const shown = geometries.flatMap(({ properties }, index) =>
      properties.from <= year && year <= properties.to ? [index] : [],
    )
    return {
      borders: { type: 'FeatureCollection', features: shown.map(decode) },
      labels: { type: 'FeatureCollection', features: shown.map(labelOf) },
    }
  }

  const historyOf = (name: string) =>
    toPeriods(geometries.map(({ properties }) => properties).filter((territory) => territory.name === name)).filter(
      (period) => period.name,
    )

  const locate = (index: number) => {
    const piece = largestPiece(geometryOf(index))
    const lngs = piece[0].map(([lng]) => lng)
    const lats = piece[0].map(([, lat]) => lat)
    const box: Box = [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)]
    // Fine enough for the smallest states, where a coarse answer can fall outside the border.
    const [lng, lat] = polylabel(piece, Math.min(box[2] - box[0], box[3] - box[1]) / 50)
    return { place: [lng, lat] as [number, number], box }
  }

  return { at, historyAt, historyOf, locate, geometryOf, boxOf }
}
