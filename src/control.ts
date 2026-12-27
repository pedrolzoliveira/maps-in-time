import type { FeatureCollection, MultiPolygon, Position } from 'geojson'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { type Satellite, SATELLITES } from '../data/control.ts'
import type { OccupationShape } from '../scripts/data/control.ts'
import { contains } from './history.ts'

export type OccupiedTopology = Topology<{ occupied: GeometryCollection<OccupationShape> }>
export type Occupied = FeatureCollection<MultiPolygon, OccupationShape>

export const decodeOccupied = (topology: OccupiedTopology) => feature(topology, topology.objects.occupied) as Occupied

const holds = (year: number) => ({ from, to }: { from: number; to: number }) => from <= year && year <= to

/** The occupation of a place in a year, if there is one. */
export const occupationAt = ({ features }: Occupied, place: Position, year: number): OccupationShape | undefined =>
  features.find(({ geometry, properties }) => holds(year)(properties) && contains(geometry, place))?.properties

/** The occupied lands that the border data paints as part of a state in a year. */
export const occupationsBy = ({ features }: Occupied, holder: string, year: number): OccupationShape[] =>
  features.map(({ properties }) => properties).filter((shape) => shape.holder === holder && holds(year)(shape))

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
