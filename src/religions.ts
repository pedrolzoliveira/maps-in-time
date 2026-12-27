import { ADDED, type Group, RELIGIONS } from '../data/religions.ts'
import type { Listed } from '../scripts/data/infobox.ts'
import type { State } from './empires.ts'

/** The religions that one source lists for a state. */
export interface ReligionList {
  /** The Wikipedia article, or nothing if the list is from Wikidata. */
  page?: string
  /** The year that the list is about, if it says so. */
  year?: number
  /** The first year that the list may be used for. */
  from?: number
  items: Listed[]
}

export interface Religions {
  /** By the title of the state's Wikipedia article, or by its Wikidata id where that has no list. */
  lists: Record<string, ReligionList>
}

/** The religions of a state in a year. */
export interface Beliefs {
  items: Listed[]
  page?: string
  /** The Wikidata item, if the list is from there. */
  wikidata?: string
  /** The year that percentages are about. */
  year?: number
}

const KNOWN = new Map(RELIGIONS.map((religion) => [religion.name, religion]))

export function religionsIn({ lists }: Religions, state: State | undefined, year: number): Beliefs | undefined {
  if (!state) return
  const added = ADDED.find(({ states, from = -Infinity, to = Infinity }) => states.includes(state.name) && from <= year && year <= to)
  if (added) {
    const { religions, page, year: about } = added
    const items = Array.isArray(religions)
      ? religions.map((name) => ({ name }))
      : Object.entries(religions).map(([name, percent]) => ({ name, percent }))
    return { items, page, ...(about && { year: about }) }
  }
  const title = state.wiki?.replaceAll('_', ' ')
  const [key, list] = [title, state.wikidata].map((id) => [id, id ? lists[id] : undefined] as const).find(([, found]) => found) ?? []
  if (!list || year < (list.from ?? -Infinity)) return
  const items = list.items.filter(
    ({ name, from = -Infinity, to = Infinity }) => Math.max(from, KNOWN.get(name)!.from ?? -Infinity) <= year && year <= to,
  )
  if (!items.length) return
  return { items, ...(list.page ? { page: list.page } : { wikidata: key }), ...(list.year && { year: list.year }) }
}

const SIDE = 5
/**
 * Divides a tile of 5 by 5 squares between groups, row by row. Percentages decide how many each gets, and at least one.
 * Without them, all get the same number, in a tile that has room for that.
 */
export function toSquares(parts: Part[]): Group[][] {
  if (parts.length < 2) return parts.map(({ group }) => [group])
  if (parts.some(({ percent }) => percent === undefined)) {
    const count = parts.length
    // Four go two by two. Otherwise each row starts further along, so that no group forms a stripe.
    if (count === 4) return [[parts[0].group, parts[1].group], [parts[2].group, parts[3].group]]
    return parts.map((_, y) => parts.map((_, x) => parts[(x + y * (count > 4 ? 2 : 1)) % count].group))
  }
  const total = parts.reduce((sum, { percent }) => sum + percent!, 0)
  const counts = parts.map(({ percent }) => Math.max(1, Math.round((percent! / total) * SIDE ** 2)))
  // The largest takes what rounding left over.
  const largest = parts.indexOf(parts.reduce((a, b) => (b.percent! > a.percent! ? b : a)))
  counts[largest] += SIDE ** 2 - counts.reduce((sum, count) => sum + count, 0)
  // Every fifth of this order has one square in each row and column, which scatters the squares of a group.
  const order = Array.from({ length: SIDE ** 2 }, (_, i) => i).sort((a, b) => rankOf(a) - rankOf(b))
  const squares: Group[] = []
  parts.flatMap(({ group }, i) => Array<Group>(counts[i]).fill(group)).forEach((group, i) => (squares[order[i]] = group))
  return Array.from({ length: SIDE }, (_, y) => squares.slice(y * SIDE, (y + 1) * SIDE))
}
const rankOf = (square: number) => {
  const [x, y] = [square % SIDE, Math.floor(square / SIDE)]
  return ((x + 2 * y) % SIDE) * SIDE + ((y * 2) % SIDE)
}

/** The order of the key. The colors were picked to stay apart for people who are color-blind too. */
export const GROUPS: { group: Group; label: string; color: string }[] = [
  { group: 'christian', label: 'Christianity', color: '#83b4eb' },
  { group: 'muslim', label: 'Islam', color: '#5aa787' },
  { group: 'hindu', label: 'Hinduism', color: '#e07b4a' },
  { group: 'buddhist', label: 'Buddhism', color: '#ceb84b' },
  { group: 'chinese', label: 'Chinese religions', color: '#8e1e0b' },
  { group: 'jewish', label: 'Judaism', color: '#8d77cf' },
  { group: 'traditional', label: 'Ancient, folk and traditional', color: '#886f4b' },
  { group: 'other', label: 'Other religions', color: '#8c467f' },
  { group: 'none', label: 'No religion', color: '#484848' },
]

export const colorOf = (group: Group) => GROUPS.find((other) => other.group === group)!.color

/** Religions with fewer people than this are too small for the map. The panel lists them. */
const LEAST_PERCENT = 5

export interface Part {
  group: Group
  /** From 0 to 100, if the source gives it. */
  percent?: number
}

/** The groups to color a state with, in the order of the key. Leaves out what the source calls a minority without a number. */
export function groupsOf(beliefs: Beliefs | undefined): Part[] {
  const parts = new Map<Group, number | undefined>()
  // A list with some percentages has them for all that matter.
  const isCounted = beliefs?.items.some(({ percent }) => percent !== undefined)
  for (const { name, percent, minor } of beliefs?.items ?? []) {
    if (isCounted ? percent === undefined : minor) continue
    const { group } = KNOWN.get(name)!
    parts.set(group, percent === undefined ? undefined : (parts.get(group) ?? 0) + percent)
  }
  return GROUPS.flatMap(({ group }) => {
    if (!parts.has(group)) return []
    const percent = parts.get(group)
    return percent === undefined ? [{ group }] : percent >= LEAST_PERCENT ? [{ group, percent }] : []
  })
}

const formatPercent = (percent: number) => (percent < 1 ? 'under 1%' : `${Math.round(percent)}%`)

/** Such as "Islam 87%" or "Judaism (minority)". */
export const describeReligion = ({ name, percent, minor }: Listed) =>
  percent !== undefined ? `${name} ${formatPercent(percent)}` : minor ? `${name} (minority)` : name
