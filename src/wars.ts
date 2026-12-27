import { AT_WAR } from '../data/wars.ts'
import type { Happening, War, WarEvent, WarEvents, When } from '../scripts/data/warlist.ts'
import { normalize } from './search.ts'
import type { State } from './empires.ts'
import type { Box } from './territories.ts'
import { FIRST_YEAR, formatYear, LAST_YEAR, yearAfter, yearBefore } from './timeline.ts'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** Such as "1 September 1939", "September 1939" or "218 BCE". */
export const formatWhen = ([year, month, day]: When) =>
  [day, month && MONTHS[month - 1], formatYear(year)].filter(Boolean).join(' ')

/** The dates of a war or an event, without repeating what the start and the end share. */
export function formatDates({ start, end, ongoing }: Pick<War, 'start' | 'end' | 'ongoing'>): string {
  if (ongoing) return `Since ${formatWhen(start)}`
  if (!end) return formatWhen(start)
  const sameYear = start[0] === end[0] && start[1] && end[1]
  const sameMonth = sameYear && start[1] === end[1] && start[2] && end[2]
  const from = sameMonth ? String(start[2]) : sameYear ? [start[2], MONTHS[start[1]! - 1]].filter(Boolean).join(' ') : formatWhen(start)
  return `${from} – ${formatWhen(end)}`
}

/** The dates of an event in the list of a year, which doesn't need to say the year again. */
export const formatEventDates = ({ start, end }: Happening, year: number) =>
  end && end[0] !== start[0] ? `${formatYear(start[0])} – ${formatYear(end[0])}` : !start[1] ? '' : formatDates({ start, end }).replace(` ${formatYear(year)}`, '')

export const endYear = ({ start, end, ongoing }: Pick<War, 'start' | 'end' | 'ongoing'>) =>
  ongoing ? LAST_YEAR : Math.min(LAST_YEAR, (end ?? start)[0])

/** Every year of a war, with one before and one after to compare the borders with. */
export function yearsOf(war: War): number[] {
  const years: number[] = []
  const last = Math.min(LAST_YEAR, yearAfter(endYear(war)))
  for (let year = Math.max(FIRST_YEAR, yearBefore(war.start[0])); year <= last; year = yearAfter(year)) years.push(year)
  return years
}

export const isAt = (year: number) => (event: Pick<War, 'start' | 'end' | 'ongoing'>) =>
  event.start[0] <= year && year <= endYear(event)

const byDate = (a: Happening, b: Happening) => (a.start[1] ?? 0) - (b.start[1] ?? 0) || (a.start[2] ?? 0) - (b.start[2] ?? 0)

/** What happened in a year: the best known events first cut to `most`, then put in order of date. Those that began earlier come last. */
export function eventsIn(events: WarEvent[], year: number, most = Infinity): WarEvent[] {
  const now = events.filter(isAt(year)).sort((a, b) => Number(b.start[0] === year) - Number(a.start[0] === year) || b.fame - a.fame)
  const [begun, going] = [true, false].map((begins) => now.slice(0, most).filter(({ start }) => (start[0] === year) === begins))
  return [...begun.sort(byDate), ...going]
}

export const eventsOf = ({ events, wars }: WarEvents, { id }: War) => (wars[id] ?? []).map((index) => events[index])

/**
 * Finds who fought in each year. A state counts from its first battle to its last. Campaigns of several years only count
 * for states that no shorter event names, because a state can join partway. One that no event names counts all along.
 * A year of the war that this leaves empty gets the states of the closest year.
 */
export function createSides(war: War, events: WarEvent[], territories: State[]): (year: number) => string[] {
  const byHand = AT_WAR[war.id]
  if (byHand) {
    const entered = Object.entries(byHand.from).flatMap(([from, names]) => names.map((name) => ({ name, year: Number(from) })))
    return (year) => {
      if (!isAt(year)(war)) return []
      const onMap = new Set(territories.filter(({ from, to }) => from <= year && year <= to).map(({ name }) => name))
      return entered.filter(({ name, year: from }) => from <= year && onMap.has(name)).map(({ name }) => name).sort((a, b) => a.localeCompare(b))
    }
  }
  const spans = new Map<string, [from: number, to: number]>()
  for (const isShort of [true, false]) {
    const known = new Set(spans.keys())
    for (const event of events.filter((event) => (event.start[0] === endYear(event)) === isShort)) {
      for (const id of event.countries ?? []) {
        if (!isShort && known.has(id)) continue
        const [from, to] = spans.get(id) ?? [Infinity, -Infinity]
        spans.set(id, [Math.min(from, event.start[0]), Math.max(to, endYear(event))])
      }
    }
  }
  for (const id of war.countries ?? []) if (!spans.has(id)) spans.set(id, [war.start[0], endYear(war)])
  const rows = territories.filter(({ wikidata }) => wikidata && spans.has(wikidata))
  const years = [...new Set([...spans.values()].flat())].filter((year) => isAt(year)(war))
  return (year) => {
    if (!isAt(year)(war)) return []
    const sidesAt = (known: number) =>
      rows.filter(({ from, to, wikidata }) => {
        const [first, last] = spans.get(wikidata!)!
        return from <= year && year <= to && first <= known && known <= last
      })
    const closest = [year, ...years.toSorted((a, b) => Math.abs(a - year) - Math.abs(b - year))]
    const fighting = closest.map(sidesAt).find((rows) => rows.length) ?? []
    return [...new Set(fighting.map(({ name }) => name))].sort((a, b) => a.localeCompare(b))
  }
}

/** A box around most of the battles. The few farthest ones would make it too wide. */
export function boxAroundEvents(events: WarEvent[]): Box | undefined {
  const places = events.flatMap(({ place }) => (place ? [place] : []))
  if (!places.length) return
  const within = (axis: 0 | 1) => {
    const sorted = places.map((place) => place[axis]).sort((a, b) => a - b)
    const cut = Math.floor(sorted.length * 0.05)
    return [sorted[cut] - 3, sorted[sorted.length - 1 - cut] + 3]
  }
  const [[west, east], [south, north]] = [within(0), within(1)]
  return [west, Math.max(south, -80), east, Math.min(north, 80)]
}

export interface FoundWar {
  war: War
  /** How good the match is, from 0 for the exact name. The country search uses the same scale. */
  rank: number
  /** The other name that it was found by. */
  alias?: string
}

/** Builds a search over the names of the wars, best known first. */
export function createWarSearch(wars: War[]): (query: string) => FoundWar[] {
  const term = (text: string) => {
    const key = normalize(text)
    return { text, key, words: key.split(' ') }
  }
  const indexed = wars.map((war) => ({ war, name: term(war.title), aliases: (war.names ?? []).map(term) }))
  return (query) => {
    const key = normalize(query)
    if (!key) return []
    const words = key.split(' ')
    const matches = (term: { words: string[] }) => words.every((word) => term.words.some((part) => part.startsWith(word)))
    const found = indexed.flatMap(({ war, name, aliases }): FoundWar[] => {
      const same = aliases.find((alias) => alias.key === key)
      const alias = aliases.find(matches)
      if (name.key === key) return [{ war, rank: 0 }]
      if (same) return [{ war, rank: 1, alias: same.text }]
      if (name.key.startsWith(key)) return [{ war, rank: 2 }]
      if (matches(name)) return [{ war, rank: 3 }]
      return alias ? [{ war, rank: 4, alias: alias.text }] : []
    })
    return found.sort((a, b) => a.rank - b.rank || b.war.fame - a.war.fame)
  }
}
