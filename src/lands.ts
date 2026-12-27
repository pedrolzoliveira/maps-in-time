import type { Feature, MultiPolygon, Polygon } from 'geojson'
import polylabel from 'polylabel'
import { type Claims, listNames } from './claims.ts'
import { type HeldLand, type Occupied, statusOf } from './control.ts'
import type { Disputes } from './disputes.ts'
import { areaOf, ringsOf } from './geometry.ts'
import { type Box, largestPiece } from './territories.ts'

/** One line of the list: a piece of land in the chosen year, and what makes it stand out. */
export interface ListedLand {
  name: string
  /** Such as "Occupied by Germany and Italy". */
  detail: string
  /** Its outlines, largest first. Land that several states occupied has one for each. */
  shapes: Feature<Polygon | MultiPolygon>[]
}

export interface LandSection {
  title: string
  lands: ListedLand[]
}

const conjunction = new Intl.ListFormat('en', { type: 'conjunction' })
const capitalized = (text: string) => text[0].toUpperCase() + text.slice(1)

const areas = new WeakMap<Polygon | MultiPolygon, number>()
function sizeOf({ geometry }: Feature<Polygon | MultiPolygon>) {
  if (!areas.has(geometry)) areas.set(geometry, areaOf(geometry))
  return areas.get(geometry)!
}

const isIn = (year: number) => ({ properties: { from, to } }: { properties: { from: number; to: number } }) => from <= year && year <= to

/** The occupiers with the same relation to the land share it: "occupied by Germany, Italy, and Bulgaria". */
function statusOfAll(shapes: Feature<Polygon | MultiPolygon, HeldLand>[]): string {
  const [first, ...rest] = [...new Set(shapes.map(({ properties }) => statusOf(properties)))]
  const { relation = 'occupied by' } = shapes[0].properties
  const others = rest.map((status) => (status.startsWith(`${relation} `) ? status.slice(relation.length + 1) : status))
  return capitalized(conjunction.format([first, ...others]))
}

function groupByName<T extends { name: string }>(shapes: Feature<MultiPolygon, T>[]) {
  const byName = new Map<string, Feature<MultiPolygon, T>[]>()
  for (const shape of shapes) {
    const { name } = shape.properties
    byName.set(name, [...(byName.get(name) ?? []), shape])
  }
  return [...byName].map(([name, found]) => ({ name, shapes: found.sort((a, b) => sizeOf(b) - sizeOf(a)) }))
}

/** The occupied lands in a year, largest first. */
export function occupiedLands({ features }: Occupied, year: number): ListedLand[] {
  return groupByName(features.filter(isIn(year)))
    .map(({ name, shapes }) => ({ name, detail: statusOfAll(shapes), shapes, size: shapes.reduce((sum, shape) => sum + sizeOf(shape), 0) }))
    .sort((a, b) => b.size - a.size)
    .map(({ size, ...land }) => land)
}

/** The lands that states claimed but did not hold in a year, by name. */
export const claimedLands = ({ features }: Claims, year: number): ListedLand[] =>
  groupByName(features.filter(isIn(year)))
    .map(({ name, shapes }) => ({
      name,
      detail: `Claimed by ${listNames(shapes.map(({ properties }) => properties.claimedBy).sort())}`,
      shapes,
    }))
    .sort((a, b) => a.name.localeCompare(b.name))

/** The disputed territories in a year, by name. */
export const disputedLands = ({ features }: Disputes, year: number): ListedLand[] =>
  features
    .filter(isIn(year))
    .map((shape) => {
      const { name, claimedBy } = shape.properties
      return { name, detail: `Claimed by ${claimedBy.replace(/^The /, 'the ')}`, shapes: [shape] }
    })
    .sort((a, b) => a.name.localeCompare(b.name))

/** A place well inside the largest piece of the land. */
export function placeIn({ shapes: [{ geometry }] }: ListedLand): [number, number] {
  const [lng, lat] = polylabel(largestPiece(geometry), 0.02)
  return [lng, lat]
}

export function boxOf({ shapes }: ListedLand): Box {
  const box: Box = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [lng, lat] of shapes.flatMap(({ geometry }) => ringsOf(geometry).flat())) {
    box[0] = Math.min(box[0], lng)
    box[1] = Math.min(box[1], lat)
    box[2] = Math.max(box[2], lng)
    box[3] = Math.max(box[3], lat)
  }
  return box
}
