import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson'

/** One entity's borders over an inclusive range of years. BCE years are negative. */
export interface Territory {
  name: string
  from: number
  to: number
  /** Larger entities this one belonged to, such as an empire. */
  memberOf?: string[]
  /** Wikipedia page title. */
  wiki?: string
  /** Wikidata item, such as "Q35355". */
  wikidata?: string
  /** Position in the map's palette. Added after simplifying. */
  color?: number
  /** Where its name goes, for a state whose largest piece may be land it only occupied. */
  label?: [lng: number, lat: number]
}

export type TerritoryFeature = Feature<Polygon | MultiPolygon, Territory>

export interface TransformResult {
  territories: FeatureCollection<Polygon | MultiPolygon, Territory>
  /** Groupings left out because their members already cover the same land. */
  composites: number
  /** Rows that could not be used, with the reason. */
  rejected: { row: number; name: string; reason: string }[]
}

/** Cliopatria names groupings in parentheses, such as "(British Empire)". */
const isComposite = (name: string) => name.startsWith('(') && name.endsWith(')')

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

function problemWith(feature: Feature): string | undefined {
  const { Name, FromYear, ToYear } = feature.properties ?? {}
  if (!text(Name)) return 'missing name'
  if (!Number.isInteger(FromYear) || !Number.isInteger(ToYear)) return 'years are not integers'
  if (FromYear > ToYear) return 'starts after it ends'
  const type = feature.geometry?.type
  if (type !== 'Polygon' && type !== 'MultiPolygon') return `unexpected geometry: ${type}`
  if (feature.geometry && 'coordinates' in feature.geometry && !feature.geometry.coordinates.length)
    return 'empty geometry'
}

export function transform(source: FeatureCollection): TransformResult {
  const features: TerritoryFeature[] = []
  const rejected: TransformResult['rejected'] = []
  let composites = 0

  source.features.forEach((feature, row) => {
    const name = text(feature.properties?.Name)
    const reason = problemWith(feature)
    if (reason) {
      rejected.push({ row, name, reason })
      return
    }
    if (isComposite(name)) {
      composites++
      return
    }
    const { FromYear, ToYear, MemberOf, Wikipedia, Wikidata } = feature.properties!
    const memberOf = text(MemberOf).split(';').map((s) => s.trim()).filter(Boolean)
    const wiki = text(Wikipedia)
    const wikidata = text(Wikidata)
    features.push({
      type: 'Feature',
      properties: {
        name,
        from: FromYear,
        to: ToYear,
        ...(memberOf.length && { memberOf }),
        ...(wiki && { wiki }),
        ...(wikidata && { wikidata }),
      },
      geometry: feature.geometry as Polygon | MultiPolygon,
    })
  })

  return { territories: { type: 'FeatureCollection', features }, composites, rejected }
}

/** The territories that existed in a year. */
export const inYear = (features: TerritoryFeature[], year: number) =>
  features.filter(({ properties: { from, to } }) => from <= year && year <= to)
