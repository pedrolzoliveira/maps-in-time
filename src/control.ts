import type { FeatureCollection, MultiPolygon, Position } from 'geojson'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { type Satellite, SATELLITES } from '../data/control.ts'
import type { OccupationShape } from '../scripts/data/control.ts'
import type { Territory } from '../scripts/data/transform.ts'
import { addEmpire, wholeOf } from './empires.ts'
import { contains } from './history.ts'
import { yearAfter } from './timeline.ts'

export type OccupiedTopology = Topology<{ occupied: GeometryCollection<OccupationShape> }>
export type Occupied = FeatureCollection<MultiPolygon, HeldLand>
type Outlines = FeatureCollection<MultiPolygon, OccupationShape>

/** Occupied land with the empire that its holder was part of, or otherwise the holder itself. */
export interface HeldLand extends OccupationShape {
  whole: string
}

export const decodeOccupied = (topology: OccupiedTopology) => feature(topology, topology.objects.occupied) as Outlines

/** Names the holders as the map does, which groups states into empires. An outline is split where that changes. */
export function groupOccupied({ features }: Outlines, territories: Territory[]): Occupied {
  return {
    type: 'FeatureCollection',
    features: features.flatMap(({ geometry, properties }) => {
      const pieces: HeldLand[] = []
      const rows = territories
        .filter(({ name, from, to }) => name === properties.holder && from <= properties.to && to >= properties.from)
        .flatMap(addEmpire)
        .sort((a, b) => a.from - b.from)
      for (const row of rows) {
        const from = Math.max(row.from, properties.from)
        const to = Math.min(row.to, properties.to)
        const before = pieces.at(-1)
        const same = before?.holder === row.name && before.whole === wholeOf(row)
        if (from > to) continue
        if (same && from <= yearAfter(before.to)) before.to = Math.max(before.to, to)
        else pieces.push({ ...properties, holder: row.name, whole: wholeOf(row), from, to })
      }
      return pieces.map((piece) => ({ type: 'Feature' as const, properties: piece, geometry }))
    }),
  }
}

const holds = (year: number) => ({ from, to }: { from: number; to: number }) => from <= year && year <= to

/** The occupation of a place in a year, if there is one. */
export const occupationAt = ({ features }: Occupied, place: Position, year: number): OccupationShape | undefined =>
  features.find(({ geometry, properties }) => holds(year)(properties) && contains(geometry, place))?.properties

/** The occupied lands that the border data paints as part of a state or empire in a year. */
export const occupationsBy = ({ features }: Occupied, holder: string, year: number): OccupationShape[] =>
  features.map(({ properties }) => properties).filter((shape) => (shape.holder === holder || shape.whole === holder) && holds(year)(shape))

/** The countries that depended on a state in a year. */
export const satellitesOf = (patron: string, year: number): Satellite[] =>
  SATELLITES.filter((satellite) => satellite.patron === patron && holds(year)(satellite))

/** What a state was a satellite of in a year, if anything. */
export const satelliteIn = (state: string, year: number): Satellite | undefined =>
  SATELLITES.find((satellite) => satellite.state === state && holds(year)(satellite))

export const withArticle = (name: string) => (/^(United|Soviet|Central)/.test(name) ? `the ${name}` : name)

/** Such as "occupied by the United States". */
export const statusOf = ({ relation = 'occupied by', occupier }: Pick<OccupationShape, 'relation' | 'occupier'>) =>
  `${relation} ${withArticle(occupier)}`
