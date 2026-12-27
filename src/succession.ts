import type { Kind, SuccessionData, SuccessionLink } from '../scripts/data/wikidata.ts'
import type { State } from './empires.ts'
import type { Entry } from './search.ts'
import { formatYear } from './timeline.ts'
import type { Branch, Side, TreeState } from './tree.ts'

export interface Successor extends TreeState {
  /** Its Wikidata ids. The data gives some states several, one for each regime. */
  ids: string[]
}

const WORDS: Record<Side, Record<Kind, string>> = {
  before: { replaced: 'Was replaced by it', separated: 'It separated from this', merged: 'Merged into it', followed: 'Came just before it' },
  after: { replaced: 'Replaced it', separated: 'Separated from it', merged: 'It merged into this', followed: 'Came just after it' },
}

export function describeSuccession([, kind, year]: SuccessionLink, side: Side): string {
  return `${WORDS[side][kind]}${year ? ` in ${formatYear(year)}` : ''}`
}

/** Finds which states came before and after another one according to Wikidata, whether or not they shared land. */
export function createSuccession(territories: State[], entries: Entry[], data: SuccessionData) {
  const known = new Map<Entry, Successor>()
  const byId = new Map<string, Successor[]>()
  for (const entry of entries) {
    const own = entry.territories.map((index) => territories[index]).filter(({ name }) => name === entry.name)
    const ids = [...new Set(own.flatMap(({ wikidata }) => wikidata ?? []))]
    const state = { name: entry.name, from: entry.from, to: entry.to, entry, ids }
    known.set(entry, state)
    for (const id of ids) byId.set(id, [...(byId.get(id) ?? []), state])
  }

  /** The state on the map with an id, or the closest in time if there are several. Otherwise what Wikidata says about it. */
  function find(id: string, near: TreeState): Successor {
    const gap = ({ from, to }: TreeState) => Math.max((from ?? 0) - (near.to ?? 0), (near.from ?? 0) - (to ?? 0), 0)
    const states = byId.get(id)
    if (states) return states.reduce((a, b) => (gap(b) < gap(a) ? b : a))
    const { name, from, to } = data[id]
    return { name, from, to, ids: [id] }
  }

  return {
    stateOf: (entry: Entry) => known.get(entry)!,
    branches(state: Successor, side: Side): Branch<Successor>[] {
      const found = new Map<string, Branch<Successor>>()
      for (const id of state.ids) {
        for (const link of data[id]?.[side] ?? []) {
          // One regime of a state after another is still the same state.
          if (state.ids.includes(link[0])) continue
          const other = find(link[0], state)
          const key = other.ids.join()
          if (!found.has(key)) found.set(key, { state: other, text: describeSuccession(link, side), weight: 0, year: link[2] })
        }
      }
      return [...found.values()].sort((a, b) => (a.state.from ?? Infinity) - (b.state.from ?? Infinity))
    },
  }
}
