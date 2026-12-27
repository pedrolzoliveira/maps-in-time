import { BRANCHES } from '../data/religions.ts'

/** A religion that Wikidata lists for a state, with the years if it gives them. */
export interface Recorded {
  id: string
  from?: number
  to?: number
}

export interface Religions {
  /** Religions by Wikidata id. `from` is about when it began. */
  religions: Record<string, { name: string; from?: number }>
  /** The religions of each state, by the state's Wikidata id. */
  recorded: Record<string, Recorded[]>
}

/** The names of the religions that Wikidata lists for a state, without those that came later or had ended. */
export function religionsIn({ religions, recorded }: Religions, state: string | undefined, year: number): string[] {
  const ids = ((state && recorded[state]) || [])
    .filter(({ id, from = -Infinity, to = Infinity }) => Math.max(from, religions[id].from ?? -Infinity) <= year && year <= to)
    .map(({ id }) => id)
  return ids.filter((id) => !BRANCHES[id]?.some((branch) => ids.includes(branch))).map((id) => religions[id].name)
}
