import { ENDS, SAME_STATE } from '../../data/wars.ts'
import { FIRST_YEAR, LAST_YEAR } from '../../src/timeline.ts'
import { normalize } from '../../src/search.ts'
import { yearOf } from './wikidata.ts'

/** A date as far as it is known: a year, a month, or a day. */
export type When = [year: number, month?: number, day?: number]

/** Something that happened, with an article on Wikipedia. */
export interface Happening {
  /** The title of its article. */
  title: string
  start: When
  /** Missing if it is the same as the start, or if it isn't over. */
  end?: When
  /** In how many languages Wikipedia has an article, which says how well known it is. */
  fame: number
  /** Wikidata ids of the states on the map that took part. */
  countries?: string[]
}

export interface War extends Happening {
  id: string
  ongoing?: true
  /** Other names people may search for. */
  names?: string[]
}

export interface WarEvent extends Happening {
  place?: [lng: number, lat: number]
  /** Set if it is a war with a page of its own on the map. */
  war?: string
}

/** Every event once, and for each war the positions of its events. */
export interface WarEvents {
  events: WarEvent[]
  wars: Record<string, number[]>
}

/** What Wikidata says about a war or an event. */
export interface Item {
  id: string
  /** Missing if it has no article. Then it only leads from a war to its battles. */
  title?: string
  fame: number
  parts: Set<string>
  dates: { property: 'start' | 'end' | 'at'; when: When }[]
  place?: [number, number]
  countries: string[]
  names: string[]
}

const DAY_MS = 86_400_000
/** How far back a war without an end can have its last event and still count as going on. */
const RECENT = LAST_YEAR - 1
const MOST_NAMES = 15
/** Longer wars than this come from mistakes in the dates. */
const LONGEST = 800

/** Reads a date of the query service, which turns the Julian dates that history books use into Gregorian ones. */
export function whenOf(time: string, precision: number, julian: boolean): When {
  const [, year, month, day] = /^([+-]?\d+)-(\d\d)-(\d\d)/.exec(time)!.map(Number)
  if (precision < 10) return [yearOf(time)!]
  if (precision < 11) return [yearOf(time)!, month]
  if (!julian) return [yearOf(time)!, month, day]
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  // The calendars drift apart by three days every four centuries, at the end of February.
  const century = Math.floor((month > 2 ? year : year - 1) / 100)
  const julianDate = new Date(date.getTime() - (century - Math.floor(century / 4) - 2) * DAY_MS)
  const shifted = julianDate.getUTCFullYear()
  return [shifted > 0 ? shifted : shifted - 1, julianDate.getUTCMonth() + 1, julianDate.getUTCDate()]
}

/** Which of two dates is earlier. A year alone counts as its beginning. */
export const compareWhen = (a: When, b: When) => a[0] - b[0] || (a[1] ?? 0) - (b[1] ?? 0) || (a[2] ?? 0) - (b[2] ?? 0)

const earliest = (list: When[]) => (list.length ? list.reduce((a, b) => (compareWhen(b, a) < 0 ? b : a)) : undefined)
const latest = (list: When[]) => (list.length ? list.reduce((a, b) => (compareWhen(b, a) > 0 ? b : a)) : undefined)

function datesOf({ id, dates }: Item): { start?: When; end?: When } {
  const of = (...properties: string[]) => dates.filter(({ property }) => properties.includes(property)).map(({ when }) => when)
  const from = earliest(of('start'))
  const start = from ?? earliest(of('at'))
  // Wars that aren't over can have a single date besides their start.
  const end: When | undefined = ENDS[id] ?? latest(of('end')) ?? (from ? undefined : latest(of('at')))
  return { start, end: start && end && compareWhen(end, start) < 0 ? undefined : end }
}

/** All parts of an item, and the parts of those. */
function allParts(items: Map<string, Item>, id: string): string[] {
  const found = new Set<string>()
  const visit = (current: string) => {
    for (const part of items.get(current)!.parts) {
      if (part === id || found.has(part)) continue
      found.add(part)
      visit(part)
    }
  }
  visit(id)
  return [...found]
}

const same = (a: When, b: When) => compareWhen(a, b) === 0

/** Puts what Wikidata says into the two files the map reads: the wars, and what happened in them. */
export function toWars(items: Map<string, Item>, warIds: Set<string>, onMap: Set<string>): { wars: War[]; events: WarEvents } {
  const describe = (item: Item, start: When, end?: When): Happening => {
    const meant = item.countries.flatMap((id) => SAME_STATE.find(({ ids }) => ids.includes(id))?.states ?? [id])
    const countries = [...new Set(meant)].filter((id) => onMap.has(id))
    return { title: item.title!, start, ...(end && !same(start, end) && { end }), fame: item.fame, ...(countries.length && { countries }) }
  }

  const wars = new Map<string, { war: War; parts: string[] }>()
  for (const id of warIds) {
    const item = items.get(id)!
    const parts = allParts(items, id)
    const dated = datesOf(item)
    const isLikely = !dated.start || !dated.end || dated.end[0] - dated.start[0] <= LONGEST
    const own = isLikely ? dated : {}
    const spans = parts.map((part) => datesOf(items.get(part)!))
    // Some wars have no dates of their own, but their battles do.
    const start = own.start ?? earliest(spans.flatMap(({ start }) => (start ? [start] : [])))
    if (!start) continue
    const last = latest(spans.flatMap(({ start, end }) => [start, end]).filter((when) => when !== undefined))
    const ongoing = !own.end && (last ?? start)[0] >= RECENT
    const end = own.end ?? (ongoing || !last || compareWhen(last, start) < 0 ? undefined : last)
    if ((end ?? start)[0] - start[0] > LONGEST) continue
    if (start[0] > LAST_YEAR || (end ?? start)[0] < FIRST_YEAR) continue
    const names = [...new Map(item.names.map((name) => [normalize(name), name])).entries()]
      .filter(([key]) => key && key !== normalize(item.title!))
      .map(([, name]) => name)
      .slice(0, MOST_NAMES)
    wars.set(id, { war: { id, ...describe(item, start, end), ...(ongoing && { ongoing }), ...(names.length && { names }) }, parts })
  }

  const events: WarEvent[] = []
  const positions = new Map<string, number>()
  const position = (id: string, start: When, end?: When) => {
    if (!positions.has(id)) {
      const item = items.get(id)!
      positions.set(id, events.length)
      events.push({ ...describe(item, start, end), ...(item.place && { place: item.place }), ...(wars.has(id) && { war: id }) })
    }
    return positions.get(id)!
  }
  const lists: Record<string, number[]> = {}
  for (const [id, { war, parts }] of wars) {
    const list = parts.filter((part) => items.get(part)!.title).flatMap((part) => {
      const { start, end = start } = datesOf(items.get(part)!)
      // Links between events are sometimes wrong, and then the years usually don't fit.
      const fits = start && end && start[0] <= (war.end ?? (war.ongoing ? [Infinity] : war.start))[0] && end[0] >= war.start[0]
      return fits ? [position(part, start, end)] : []
    })
    if (list.length) lists[id] = list
  }
  return { wars: [...wars.values()].map(({ war }) => war).sort((a, b) => b.fame - a.fame), events: { events, wars: lists } }
}
