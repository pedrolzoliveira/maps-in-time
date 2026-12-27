import type { Feature, FeatureCollection, MultiPolygon } from 'geojson'
import type { Claim, ClaimedLand } from '../../data/claims.ts'
import { areaOf } from '../../src/geometry.ts'
import { boxSize, combine, inside, landOf, outside, polygonsOf, type Shape } from './control.ts'
import type { Territory } from './transform.ts'

/** One claim over the years when its outline stayed the same. */
export type ClaimShape = Omit<Claim, 'land' | 'within' | 'except'> & Omit<ClaimedLand, 'claims' | 'sources'> & {
  /** Where the text about who was on the land comes from. */
  groundSources: ClaimedLand['sources']
}

/** Smaller pieces are mostly slivers along coasts that don't quite match, in square degrees. */
const SMALLEST = 0.15

/** The part of each claimed land that the claimant does not hold in the border data. */
export async function claimOutlines(
  shapes: Feature<Shape, Territory>[],
  lands: ClaimedLand[],
): Promise<FeatureCollection<MultiPolygon, ClaimShape>> {
  const outlines = await Promise.all(
    lands.flatMap(({ claims, sources: groundSources, ...about }) =>
      claims.map(async ({ land, within, except = [], ...claim }) => {
        const countries = land.flatMap((item) => landOf(shapes, item))
        const area = await combine('-i land.json -dissolve -simplify visvalingam weighted interval=2km keep-shapes', {
          'land.json': countries,
        })
        const claimed = await inside(area!, [{ type: 'Polygon', coordinates: [[...within, within[0]]] }])
        if (!claimed) throw new Error(`The outline of ${about.name}, ${claim.claimedBy}, holds no land`)

        const leftOut = [...claim.states, ...except]
        const held = shapes.filter(
          ({ properties: { name, from, to } }) => leftOut.includes(name) && from <= claim.to && to >= claim.from,
        )
        const starts = new Set([claim.from, claim.to + 1])
        for (const { properties: { from, to } } of held)
          for (const year of [from, to + 1]) if (year > claim.from && year <= claim.to) starts.add(year)
        const years = [...starts].sort((a, b) => a - b)

        const found: Feature<MultiPolygon, ClaimShape>[] = []
        for (let i = 0; i + 1 < years.length; i++) {
          const [from, to] = [years[i], years[i + 1] - 1]
          const own = held.filter(({ properties }) => properties.from <= from && to <= properties.to)
          const rest = own.length ? await outside(claimed, own.map(({ geometry }) => geometry)) : claimed
          const pieces = rest ? polygonsOf(rest).filter((polygon) => !isSliver(polygon)) : []
          if (!pieces.length) continue
          const outline: MultiPolygon = { type: 'MultiPolygon', coordinates: pieces }
          const last = found.at(-1)
          const size = areaOf(outline)
          if (last?.properties.to === from - 1 && Math.abs(areaOf(last.geometry) - size) < size / 1000) last.properties.to = to
          else found.push({ type: 'Feature', properties: { ...about, groundSources, ...claim, from, to }, geometry: outline })
        }
        if (!found.length) console.warn(`${claim.claimedBy} holds all of ${about.name} from ${claim.from} to ${claim.to}`)
        return found
      }),
    ),
  )
  return { type: 'FeatureCollection', features: outlines.flat() }
}

/** Small, or a thin strip that fills little of the box around it. */
function isSliver(polygon: MultiPolygon['coordinates'][number]): boolean {
  const size = areaOf({ type: 'Polygon', coordinates: polygon })
  return size < SMALLEST || size < boxSize(polygon) / 25
}
