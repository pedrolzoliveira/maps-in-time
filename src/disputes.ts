import type { FeatureCollection, MultiPolygon, Position } from 'geojson'
import type { Dispute } from '../data/disputes.ts'
import { contains } from './history.ts'

export type Disputes = FeatureCollection<MultiPolygon, Dispute>

/** The dispute over a place in a year, if there is one. */
export const disputeAt = ({ features }: Disputes, place: Position, year: number): Dispute | undefined =>
  features.find(
    ({ geometry, properties: { from, to } }) => from <= year && year <= to && contains(geometry, place),
  )?.properties
