import type { Feature, FeatureCollection, MultiPolygon, Point, Position } from 'geojson'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import type { ClaimShape } from '../scripts/data/claims.ts'
import { contains } from './history.ts'
import { labelFor } from './territories.ts'

export type ClaimTopology = Topology<{ claims: GeometryCollection<ClaimShape> }>
export type Claims = FeatureCollection<MultiPolygon, ClaimShape>

export function decodeClaims(topology: ClaimTopology): Claims {
  const { features } = feature(topology, topology.objects.claims) as FeatureCollection<MultiPolygon, ClaimShape>
  return { type: 'FeatureCollection', features }
}

const claimsIn = ({ features }: Claims, year: number) =>
  features.filter(({ properties: { from, to } }) => from <= year && year <= to)

/** The claims to a place by states that did not hold it in a year. */
export const claimsAt = (claims: Claims, place: Position, year: number): ClaimShape[] =>
  claimsIn(claims, year).filter(({ geometry }) => contains(geometry, place)).map(({ properties }) => properties)

/** The land that a state or empire claimed in a year but did not hold. */
export const claimsBy = (claims: Claims, state: string, year: number): ClaimShape[] =>
  claimsIn(claims, year).map(({ properties }) => properties).filter(({ states }) => states.includes(state))

/** Such as "Britain and the United States". */
export function listNames(names: string[]): string {
  const unique = [...new Set(names)]
  return unique.length < 2 ? unique.join() : `${unique.slice(0, -1).join(', ')} and ${unique.at(-1)}`
}

/** One label for each claimed land in a year, with everyone who claimed it. */
export function claimLabels(claims: Claims, year: number): Feature<Point, { name: string; size: number }>[] {
  const lands = new Map<string, Claims['features']>()
  for (const claim of claimsIn(claims, year)) {
    const { name } = claim.properties
    lands.set(name, [...(lands.get(name) ?? []), claim])
  }
  return [...lands].map(([name, all]) => {
    const [{ geometry, properties }] = all
      .map(({ geometry }) => labelFor({ type: 'Feature', properties: { name, whole: name }, geometry }))
      .sort((a, b) => b.properties.size - a.properties.size)
    const claimants = listNames(all.map((claim) => claim.properties.claimedBy))
    return { type: 'Feature', geometry, properties: { name: `${name}\n(claimed by ${claimants})`, size: properties.size } }
  })
}
