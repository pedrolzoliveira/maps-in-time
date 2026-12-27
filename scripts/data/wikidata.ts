/** How one state is linked to another in Wikidata. "replaced" is the stronger claim; "followed" only gives an order. */
export type Kind = 'replaced' | 'followed' | 'separated' | 'merged'

/** [Wikidata id of the other state, how they are linked, the year if Wikidata gives one] */
export type SuccessionLink = [id: string, kind: Kind, year?: number]

export interface SuccessionState {
  name: string
  from?: number
  to?: number
  before?: SuccessionLink[]
  after?: SuccessionLink[]
}

/** States by Wikidata id. */
export type SuccessionData = Record<string, SuccessionState>

interface Snak {
  snaktype: string
  datavalue?: { value: { id?: string; time?: string; precision?: number } }
}

export interface Claim {
  rank: 'preferred' | 'normal' | 'deprecated'
  mainsnak: Snak
  qualifiers?: Record<string, Snak[]>
}

export interface Item {
  id: string
  labels?: Record<string, { value: string }>
  claims?: Record<string, Claim[]>
}

const PROPERTIES: Record<string, { side: 'before' | 'after'; kind: Kind }> = {
  P1365: { side: 'before', kind: 'replaced' },
  P1366: { side: 'after', kind: 'replaced' },
  P807: { side: 'before', kind: 'separated' },
  P7888: { side: 'after', kind: 'merged' },
  P155: { side: 'before', kind: 'followed' },
  P156: { side: 'after', kind: 'followed' },
}
/** Strongest first. Two states can be linked in several ways, and only the strongest is kept. */
const STRENGTH: Kind[] = ['replaced', 'separated', 'merged', 'followed']
const YEAR_PRECISION = 9

/** Reads "+1453-05-29T00:00:00Z". Returns undefined for a date that is only known to the decade or century. */
export function yearOf({ datavalue }: Snak): number | undefined {
  const { time, precision = 0 } = datavalue?.value ?? {}
  const match = /^([+-]\d+)-/.exec(time ?? '')
  return match && precision >= YEAR_PRECISION ? Number(match[1]) || undefined : undefined
}

const claimsOf = ({ claims }: Item, property: string) => (claims?.[property] ?? []).filter(({ rank }) => rank !== 'deprecated')

function yearsOf(item: Item, property: string): number[] {
  const claims = claimsOf(item, property)
  const preferred = claims.filter(({ rank }) => rank === 'preferred')
  return (preferred.length ? preferred : claims).flatMap(({ mainsnak }) => yearOf(mainsnak) ?? [])
}

/** The items that an item is linked to. */
export const linkedIds = (item: Item): string[] =>
  Object.keys(PROPERTIES).flatMap((property) => claimsOf(item, property).flatMap(({ mainsnak }) => mainsnak.datavalue?.value.id ?? []))

/** Collects the links between items. Wikidata often has a link on only one of the two, so each counts for both. */
export function toSuccession(items: Item[]): SuccessionData {
  const data: SuccessionData = {}
  for (const item of items) {
    const from = yearsOf(item, 'P571')
    const to = yearsOf(item, 'P576')
    data[item.id] = {
      name: item.labels?.en?.value ?? item.labels?.mul?.value ?? item.id,
      ...(from.length && { from: Math.min(...from) }),
      ...(to.length && { to: Math.max(...to) }),
    }
  }
  const add = (id: string, side: 'before' | 'after', link: SuccessionLink) => {
    const links = (data[id][side] ??= [])
    const known = links.findIndex(([other]) => other === link[0])
    if (known === -1) links.push(link)
    else if (STRENGTH.indexOf(link[1]) < STRENGTH.indexOf(links[known][1]) || (link[1] === links[known][1] && link[2] && !links[known][2]))
      links[known] = link
  }
  for (const item of items) {
    for (const [property, { side, kind }] of Object.entries(PROPERTIES)) {
      for (const { mainsnak, qualifiers } of claimsOf(item, property)) {
        const other = mainsnak.datavalue?.value.id
        if (!other || other === item.id || !data[other]) continue
        const snak = qualifiers?.P585?.[0] ?? qualifiers?.P580?.[0]
        const year = snak && yearOf(snak)
        const link = (id: string): SuccessionLink => (year ? [id, kind, year] : [id, kind])
        add(item.id, side, link(other))
        add(other, side === 'before' ? 'after' : 'before', link(item.id))
      }
    }
  }
  return data
}
