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

/** One statement in Wikidata: a state, a property, the other state, and when. */
export interface Statement {
  item: string
  property: string
  other: string
  year?: number
}

export const PROPERTIES: Record<string, { side: 'before' | 'after'; kind: Kind }> = {
  P1365: { side: 'before', kind: 'replaced' },
  P1366: { side: 'after', kind: 'replaced' },
  P807: { side: 'before', kind: 'separated' },
  P7888: { side: 'after', kind: 'merged' },
  P155: { side: 'before', kind: 'followed' },
  P156: { side: 'after', kind: 'followed' },
}
/** Strongest first. Two states can be linked in several ways, and only the strongest is kept. */
const STRENGTH: Kind[] = ['replaced', 'separated', 'merged', 'followed']

/** Reads "1453-05-29T00:00:00Z". The query service has a year 0 for 1 BCE, and this project doesn't. */
export function yearOf(time?: string): number | undefined {
  const match = /^([+-]?\d+)-/.exec(time ?? '')
  if (!match) return
  const year = Number(match[1])
  return year > 0 ? year : year - 1
}

/** Collects the links between states. Wikidata often has a link on only one of the two, so each counts for both. */
export function toSuccession(states: Map<string, SuccessionState>, statements: Statement[]): SuccessionData {
  const data: SuccessionData = {}
  const add = (id: string, side: 'before' | 'after', link: SuccessionLink) => {
    const links = ((data[id] ??= { ...states.get(id)! })[side] ??= [])
    const known = links.findIndex(([other]) => other === link[0])
    if (known === -1) return links.push(link)
    const stronger = STRENGTH.indexOf(links[known][1]) - STRENGTH.indexOf(link[1])
    if (stronger > 0 || (stronger === 0 && !links[known][2])) links[known] = link
  }
  for (const { item, property, other, year } of statements) {
    if (item === other || !states.has(item) || !states.has(other)) continue
    const { side, kind } = PROPERTIES[property]
    const link = (id: string): SuccessionLink => (year ? [id, kind, year] : [id, kind])
    add(item, side, link(other))
    add(other, side === 'before' ? 'after' : 'before', link(item))
  }
  return data
}

/**
 * Leaves out what is not a clear succession of states. Off the map, Wikidata also links provinces, periods and cultures:
 * these go if they have no dates, or if they only "follow" a state.
 */
export function withoutNoise(data: SuccessionData, onMap: Set<string>): SuccessionData {
  const result: SuccessionData = {}
  const isDated = (id: string) => data[id].from !== undefined || data[id].to !== undefined
  const keep = (id: string) => (links: SuccessionLink[] = []) =>
    links.filter(([other, kind]) => {
      const outside = [id, other].filter((state) => !onMap.has(state))
      return outside.every(isDated) && (!outside.length || kind !== 'followed')
    })
  for (const [id, { before, after, ...state }] of Object.entries(data)) {
    const [earlier, later] = [before, after].map(keep(id))
    if (earlier.length || later.length)
      result[id] = { ...state, ...(earlier.length && { before: earlier }), ...(later.length && { after: later }) }
  }
  return result
}
