import { readFileSync } from 'node:fs'
import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from 'geojson'
import mapshaper from 'mapshaper'
import { feature } from 'topojson-client'
import { DRAWN_AREAS } from '../../data/drawn-areas.ts'
import type { Land, Occupation } from '../../data/control.ts'
import type { Correction } from '../../data/corrections.ts'
import { areaOf } from '../../src/geometry.ts'
import { labelFor } from '../../src/territories.ts'
import type { Territory, TerritoryFeature } from './transform.ts'

export type Shape = Polygon | MultiPolygon

export const polygonsOf = ({ type, coordinates }: Shape): Position[][][] => (type === 'Polygon' ? [coordinates] : coordinates)

export const boxSize = ([ring]: Position[][]) => {
  const [xs, ys] = [ring.map(([x]) => x), ring.map(([, y]) => y)]
  const size = (values: number[]) =>
    values.reduce((max, v) => Math.max(max, v), -Infinity) - values.reduce((min, v) => Math.min(min, v), Infinity)
  return size(xs) * size(ys)
}

/** Clipping leaves specks where two borders almost match. A small piece stays if it is a whole island of the holder. */
export function withoutSpecks(polygons: Position[][][], holder: Position[][][] = []): Position[][][] {
  const sizes = polygons.map(boxSize)
  const largest = Math.max(...sizes)
  const islands = new Set(holder.map(sidesOf))
  return polygons.filter((polygon, i) => sizes[i] > largest / 200 || islands.has(sidesOf(polygon)))
}

/** Where a piece starts and ends. Only a piece that wasn't cut keeps all four sides. */
function sidesOf([ring]: Position[][]): string {
  const xs = ring.map(([x]) => x)
  const ys = ring.map(([, y]) => y)
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((side) => side.toFixed(2)).join()
}

/** Runs a mapshaper command on shapes and gives back one shape, or nothing if no land is left. */
export async function combine(commands: string, input: Record<string, Shape[]>): Promise<Shape | undefined> {
  const files = Object.fromEntries(
    Object.entries(input).map(([name, shapes]) => [
      name,
      JSON.stringify({
        type: 'FeatureCollection',
        features: shapes.map((geometry) => ({ type: 'Feature', properties: {}, geometry })),
      }),
    ]),
  )
  const output = await mapshaper.applyCommands(`${commands} -dissolve -o out.json format=geojson geojson-type=FeatureCollection`, files)
  const { features } = JSON.parse(output['out.json'].toString()) as FeatureCollection<Shape | null>
  const polygons = features.flatMap(({ geometry }) => (geometry ? polygonsOf(geometry) : []))
  return polygons.length ? { type: 'MultiPolygon', coordinates: polygons } : undefined
}

/** The part of a shape inside a piece of land. */
export const inside = (shape: Shape, land: Shape[]) => combine('-i shape.json -clip land.json', { 'shape.json': [shape], 'land.json': land })
export const outside = (shape: Shape, land: Shape[]) => combine('-i shape.json -erase land.json', { 'shape.json': [shape], 'land.json': land })

const boxShape = ([west, south, east, north]: [number, number, number, number]): Polygon => ({
  type: 'Polygon',
  coordinates: [[[west, south], [west, north], [east, north], [east, south], [west, south]]],
})

function todaysCountry(name: string): Shape {
  const world = JSON.parse(readFileSync('node_modules/world-atlas/countries-10m.json', 'utf8'))
  const { features } = feature(world, world.objects.countries) as unknown as FeatureCollection<Shape>
  const country = features.find(({ properties }) => properties!.name === name)
  if (!country) throw new Error(`Natural Earth has no country named ${name}`)
  return country.geometry
}

export function landOf(shapes: Feature<Shape, Territory>[], land: Land): Shape[] {
  if (land[1] === 'drawn') {
    const line = DRAWN_AREAS[land[0]]
    return [{ type: 'Polygon', coordinates: [[...line, line[0]]] }]
  }
  const [state, year] = land
  if (year === 'today') return [todaysCountry(state)]
  const found = shapes.filter(({ properties: { name, from, to } }) => name === state && from <= year && year <= to)
  if (!found.length) throw new Error(`No territory named ${state} in ${year}`)
  return found.map(({ geometry }) => geometry)
}

/** Gives land back to the state it belonged to. Rows that only partly fall in the years are split. */
export async function correct(territories: TerritoryFeature[], corrections: Correction[]): Promise<TerritoryFeature[]> {
  let rows = [...territories]
  // The colors depend on the order of the rows, so new rows take the place of the ones they come from.
  const place = new Map(territories.map((row, i) => [row, i]))
  for (const { from: holder, years: [first, last], to, land: source } of corrections) {
    const land = landOf(territories, source)
    const model = territories.find(({ properties: { name } }) => name === to)!
    const isTouched = ({ properties: { name, from, to: end } }: TerritoryFeature) =>
      (name === holder || name === to) && from <= last && end >= first
    const touched = rows.filter(isTouched)
    const kept = rows.filter((row) => !isTouched(row))
    const starts = new Set([first, last + 1])
    for (const { properties: { from, to: end } } of touched) starts.add(from).add(end + 1)
    const breaks = [...starts].sort((a, b) => a - b)

    for (let i = 0; i + 1 < breaks.length; i++) {
      const [from, end] = [breaks[i], breaks[i + 1] - 1]
      const now = touched.filter(({ properties }) => properties.from <= from && end <= properties.to)
      const add = (row: TerritoryFeature, geometry: Shape = row.geometry) => {
        const added = { ...row, properties: { ...row.properties, from, to: end }, geometry }
        place.set(added, place.get(row)!)
        kept.push(added)
      }
      if (from < first || end > last) {
        for (const row of now) add(row)
        continue
      }
      const holders = now.filter(({ properties: { name } }) => name === holder)
      const owners = now.filter(({ properties: { name } }) => name === to)
      const returned: Shape[] = []
      for (const row of holders) {
        const piece = await inside(row.geometry, land)
        const rest = piece ? await outside(row.geometry, land) : row.geometry
        if (piece) returned.push(piece)
        if (rest) add(row, rest)
      }
      if (!returned.length) throw new Error(`${holder} holds no land of ${to} from ${from} to ${end}`)
      const whole = await combine('-i land.json', { 'land.json': [...returned, ...owners.map(({ geometry }) => geometry)] })
      add(owners[0] ?? model, whole!)
    }
    rows = kept
  }
  // Rows that were split without changing are joined again.
  const joined: TerritoryFeature[] = []
  for (const row of rows.sort((a, b) => place.get(a)! - place.get(b)! || a.properties.from - b.properties.from)) {
    const { name, from } = row.properties
    const previous = joined.find(({ properties: p, geometry }) => p.name === name && p.to === from - 1 && geometry === row.geometry)
    if (previous) previous.properties.to = row.properties.to
    else joined.push(row)
  }
  return joined
}

/** One occupation over the years when its outline stayed the same. */
export type OccupationShape = Omit<Occupation, 'years' | 'land' | 'except' | 'box' | 'heldBy'> & {
  /** The state that holds the land in the border data. */
  holder: string
  from: number
  to: number
}

/** The part of each occupied land that the occupier holds in the border data. */
export async function occupationOutlines(
  shapes: Feature<Shape, Territory>[],
  occupations: Occupation[],
): Promise<FeatureCollection<MultiPolygon, OccupationShape>> {
  const outlines = await Promise.all(
    occupations.map(async ({ years, land, except = [], box, heldBy, ...rest }) => {
      let area: Shape[] = land.flatMap((item) => landOf(shapes, item))
      if (box) {
        const cut = await inside((await combine('-i land.json', { 'land.json': area }))!, [boxShape(box)])
        if (!cut) throw new Error(`The box for ${rest.name} holds no land`)
        area = [cut]
      }
      if (except.length) {
        const cut = await outside((await combine('-i land.json', { 'land.json': area }))!, except.flatMap((item) => landOf(shapes, item)))
        if (!cut) throw new Error(`Nothing is left of ${rest.name}`)
        area = [cut]
      }
      const found: Feature<MultiPolygon, OccupationShape>[] = []
      for (const [first, last] of years) {
        const rows = shapes
          .filter(({ properties: { name, from, to } }) => heldBy.includes(name) && from <= last && to >= first)
          .sort((a, b) => a.properties.from - b.properties.from)
        let any = false
        for (const { geometry, properties } of rows) {
          const part = await inside(geometry, area)
          if (!part) continue
          const outline: MultiPolygon = { type: 'MultiPolygon', coordinates: withoutSpecks(polygonsOf(part), polygonsOf(geometry)) }
          const size = areaOf(outline)
          // Where borders almost match, a sliver is left that nobody occupied.
          if (size < 0.005 * area.reduce((sum, shape) => sum + areaOf(shape), 0) && size < 0.3) continue
          any = true
          const from = Math.max(first, properties.from)
          const to = Math.min(last, properties.to)
          const same = found.find(
            ({ properties: p, geometry: g }) =>
              p.holder === properties.name && p.to === from - 1 && Math.abs(areaOf(g) - size) < size / 200,
          )
          if (same) same.properties.to = to
          else found.push({ type: 'Feature', properties: { ...rest, holder: properties.name, from, to }, geometry: outline })
        }
        if (!any) console.warn(`Nothing found for ${rest.name}, ${rest.occupier}, ${first} to ${last}`)
      }
      return found
    }),
  )
  return { type: 'FeatureCollection', features: outlines.flat() }
}

/** A spot for the name of each occupier inside its own land, by position in the data. */
export async function labelSpots(
  shapes: Feature<Shape, Territory>[],
  { features }: FeatureCollection<MultiPolygon, OccupationShape>,
): Promise<Map<number, [number, number]>> {
  const spots = new Map<number, [number, number]>()
  await Promise.all(
    shapes.map(async ({ geometry, properties: { name, from, to } }, index) => {
      const taken = features.filter(({ properties: p }) => p.holder === name && p.from <= to && p.to >= from)
      if (!taken.length) return
      const own = await outside(geometry, taken.map(({ geometry }) => geometry))
      if (!own) return
      const [lng, lat] = labelFor({ type: 'Feature', properties: { name, whole: name }, geometry: own }).geometry.coordinates
      spots.set(index, [Number(lng.toFixed(2)), Number(lat.toFixed(2))])
    }),
  )
  return spots
}
