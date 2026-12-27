import type { Feature, FeatureCollection, MultiPolygon, Point, Polygon, Position } from 'geojson'
import polylabel from 'polylabel'
import { feature, merge } from 'topojson-client'
import type { MultiPolygon as TopoMultiPolygon, Polygon as TopoPolygon, Topology } from 'topojson-specification'
import { SWAPPED } from '../data/empires.ts'
import { addEmpire, belongsTo, type State, unswap, wholeOf } from './empires.ts'
import { areaOf } from './geometry.ts'
import { contains, type Period, prefer, toPeriods } from './history.ts'
import { PALETTE } from './palette.ts'

type TerritoryShape = (TopoPolygon<State> | TopoMultiPolygon<State>) & { properties: State }
export type TerritoryTopology = Topology<{ territories: { type: 'GeometryCollection'; geometries: TerritoryShape[] } }>

/** `whole` is the empire a state was part of, or otherwise the state itself. */
type Border = Feature<Polygon | MultiPolygon, { name: string; whole: string; inEmpire: boolean; color: string; index: number }>
type Label = Feature<Point, { name: string; whole: string; size: number }>
type Outline = Feature<Polygon | MultiPolygon, { whole: string }>

/** The data leaves the middle of Iran with the Dutch East Indies when it swaps them, so this gives it back. */
function fillHoles(shapes: TerritoryShape[]): TerritoryShape[] {
  const result = [...shapes]
  const line = (ring: number[]) => ring.map((arc) => (arc < 0 ? ~arc : arc)).sort((a, b) => a - b).join()
  for (const { states, from, to } of SWAPPED) {
    const [outer, inner] = [...states].reverse().map((state) =>
      result.findIndex(({ properties: p }) => p.name === state && p.from === from && p.to === to),
    )
    const [around, pieces] = [result[outer], result[inner]]
    if (around?.type !== 'Polygon' || pieces?.type !== 'MultiPolygon') continue
    const [edge, ...holes] = around.arcs
    const filled = new Set(holes.map(line))
    const left = pieces.arcs.filter(([ring]) => !filled.has(line(ring)))
    const given = new Set(pieces.arcs.map(([ring]) => line(ring)))
    result[outer] = { ...around, arcs: [edge, ...holes.filter((hole) => !given.has(line(hole)))] }
    result[inner] = { ...pieces, arcs: left }
  }
  return result
}

/** The shapes of the data in their own order, with what it swapped put right. */
export const repair = (shapes: TerritoryShape[]) => fillHoles(unswap(shapes))

/** Marks which states belonged to one empire. */
export function groupEmpires(topology: TerritoryTopology): TerritoryTopology {
  const { territories } = topology.objects
  const geometries = repair(territories.geometries).flatMap((shape, row) =>
    addEmpire(shape.properties).map((properties) => ({ ...shape, properties: { ...properties, row } })),
  )
  // Colonies that the data doesn't link to their empire have a color of their own there.
  const colors = new Map<string, number | undefined>()
  for (const { properties: { empire, name, memberOf, color } } of geometries) {
    if (empire && (memberOf || name === empire) && !colors.has(empire)) colors.set(empire, color)
  }
  for (const { properties } of geometries) {
    if (properties.empire && !properties.memberOf) properties.color = colors.get(properties.empire) ?? properties.color
  }
  return { ...topology, objects: { territories: { ...territories, geometries } } }
}

export interface Snapshot {
  borders: FeatureCollection<Polygon | MultiPolygon, Border['properties']>
  labels: FeatureCollection<Point, Label['properties']>
  /** Each empire as one shape, without the borders between its parts. */
  empires: FeatureCollection<Polygon | MultiPolygon, Outline['properties']>
}

/** Twice the area of a ring in square degrees, corrected for how a degree narrows towards the poles. */
function ringSize(ring: Position[]): number {
  let sum = 0
  for (let i = 1; i < ring.length; i++) sum += ring[i - 1][0] * ring[i][1] - ring[i][0] * ring[i - 1][1]
  return Math.abs(sum) * Math.cos((ring[0][1] * Math.PI) / 180)
}

export function largestPiece(geometry: Polygon | MultiPolygon): Position[][] {
  const pieces = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  return pieces.reduce((a, b) => (ringSize(b[0]) > ringSize(a[0]) ? b : a))
}

/** Puts the name inside the largest piece of a territory, unless it has a spot of its own. */
export function labelFor(
  { geometry, properties: { name, whole } }: Feature<Polygon | MultiPolygon, { name: string; whole: string }>,
  spot?: [number, number],
): Label {
  const largest = largestPiece(geometry)
  const [x, y] = spot ?? polylabel(largest, 0.5)
  return {
    type: 'Feature',
    properties: { name, whole, size: ringSize(largest[0]) },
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

export interface Part {
  name: string
  /** Whether these are the lands that the data only names after the empire. */
  unnamed: boolean
  /** From 0 to 1. */
  share: number
}

export interface Atlas {
  /** The borders and names in a year. */
  at(year: number): Snapshot
  /** Everyone who held a place, in order. Empty where no state is ever recorded, such as at sea.
   * Where the data gives a year to two states, it shows the one with the given name. */
  historyAt(place: Position, name?: string): Period[]
  /** The runs of years when a state or empire is on the map, in order. Empty if the name is unknown. */
  historyOf(name: string): Period[]
  /** A point inside the largest piece of a territory, and the box around that piece. */
  locate(index: number): { place: [number, number]; box: Box }
  geometryOf(index: number): Polygon | MultiPolygon
  /** The box around a whole territory. */
  boxOf(index: number): Box
  /** Several territories as one shape. */
  merged(indices: number[]): Polygon | MultiPolygon
  boxAround(indices: number[]): Box
  /** The territories of a state or empire in a year. */
  landsOf(name: string, year: number): number[]
  /** The parts of an empire in a year, largest first. */
  partsOf(name: string, year: number): Part[]
}

export function atlas(topology: TerritoryTopology): Atlas {
  const { geometries } = topology.objects.territories
  // Decoding all 11,504 shapes up front would be slow, so each is decoded when first shown.
  const decoded = new Map<number, Border>()
  const labels = new Map<number, Label>()

  const decode = (index: number) => {
    let border = decoded.get(index)
    if (!border) {
      const { geometry, properties } = feature(topology, geometries[index]) as Feature<Polygon | MultiPolygon, State>
      border = {
        type: 'Feature',
        properties: {
          name: properties.name,
          whole: wholeOf(properties),
          inEmpire: Boolean(properties.empire),
          color: PALETTE[properties.color!],
          index,
        },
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

  const merged = (indices: number[]) =>
    indices.length === 1
      ? geometryOf(indices[0])
      : merge(topology as Topology, indices.map((index) => geometries[index]) as TopoPolygon[])

  const boxAround = (indices: number[]) =>
    indices.map(boxOf).reduce<Box>(
      (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])],
      [Infinity, Infinity, -Infinity, -Infinity],
    )

  const landsOf = (name: string, year: number) =>
    geometries.flatMap(({ properties }, index) =>
      properties.from <= year && year <= properties.to && belongsTo(name, properties) ? [index] : [],
    )

  const partsOf = (name: string, year: number): Part[] => {
    const lands = landsOf(name, year)
    const areas = new Map<string, number>()
    for (const index of lands) {
      const part = geometries[index].properties.name
      areas.set(part, (areas.get(part) ?? 0) + areaOf(geometryOf(index)))
    }
    const total = [...areas.values()].reduce((sum, area) => sum + area, 0)
    return [...areas]
      .map(([part, area]) => ({ name: part, unnamed: part === name, share: area / total }))
      .sort((a, b) => b.share - a.share)
  }

  const outlines = new Map<string, Outline>()
  const outlineOf = (whole: string, indices: number[]) => {
    const key = indices.join()
    let outline = outlines.get(key)
    if (!outline) outlines.set(key, (outline = { type: 'Feature', properties: { whole }, geometry: merged(indices) }))
    return outline
  }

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
    const empires = new Map<string, number[]>()
    for (const index of shown) {
      const { empire } = geometries[index].properties
      if (empire) empires.set(empire, [...(empires.get(empire) ?? []), index])
    }
    return {
      borders: { type: 'FeatureCollection', features: shown.map(decode) },
      labels: { type: 'FeatureCollection', features: shown.map(labelOf) },
      empires: { type: 'FeatureCollection', features: [...empires].map(([whole, indices]) => outlineOf(whole, indices)) },
    }
  }

  const historyOf = (name: string) =>
    toPeriods(
      geometries.map(({ properties }) => properties).filter((territory) => belongsTo(name, territory)),
      () => name,
    ).filter((period) => period.name)

  const locate = (index: number) => {
    const piece = largestPiece(geometryOf(index))
    const lngs = piece[0].map(([lng]) => lng)
    const lats = piece[0].map(([, lat]) => lat)
    const box: Box = [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)]
    // Fine enough for the smallest states, where a coarse answer can fall outside the border.
    const [lng, lat] = polylabel(piece, Math.min(box[2] - box[0], box[3] - box[1]) / 50)
    return { place: [lng, lat] as [number, number], box }
  }

  return { at, historyAt, historyOf, locate, geometryOf, boxOf, merged, boxAround, landsOf, partsOf }
}
