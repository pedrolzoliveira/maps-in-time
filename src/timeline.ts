export const FIRST_YEAR = -3400
export const LAST_YEAR = 2026
/** The last year isn't over, so the map says how far it goes. */
export const LAST_DAY = '27 December 2026'
export const START_YEAR = 1800

/** The calendar goes from 1 BCE straight to 1 CE. */
export const yearAfter = (year: number) => (year === -1 ? 1 : year + 1)
export const yearBefore = (year: number) => (year === 1 ? -1 : year - 1)

/** The years when at least one border or name changes, in order. */
export function changeYears(ranges: { from: number; to: number }[]): number[] {
  const years = new Set<number>()
  for (const { from, to } of ranges) {
    years.add(from)
    // The year after a range ends is when the territory disappears.
    years.add(yearAfter(to))
  }
  years.delete(0)
  return [...years].filter((year) => year <= LAST_YEAR).sort((a, b) => a - b)
}

/** The position of the last change at or before a year. */
export function changeIndex(years: number[], year: number): number {
  const after = years.findIndex((change) => change > year)
  return after === -1 ? years.length - 1 : Math.max(0, after - 1)
}

export const formatYear = (year: number) => (year < 0 ? `${-year} BCE` : year < 1000 ? `${year} CE` : `${year}`)

export const formatRange = (from: number, to: number) =>
  from === to ? formatYear(from) : `${formatYear(from)} – ${formatYear(to)}`

export interface Address {
  year?: number
  place?: [number, number]
  state?: string
  /** How the state is followed through time, if it is. */
  view?: View
  /** The title of the war that is shown. */
  war?: string
}

export type View = 'map' | 'tree' | 'succession'

/** A year and, if one is selected, a state or a place: "1800", "1800:Qing Dynasty", "1800:Qing Dynasty/tree"
 * or "1800@13.4,52.5". A war comes before all of these: "1942/World War II". */
export function formatAddress({ year, place, state, view, war }: Address & { year: number }): string {
  if (war) return `${year}/${war}`
  if (state) return `${year}:${state}${view ? `/${view}` : ''}`
  return place ? `${year}@${place.map((value) => Number(value.toFixed(3))).join(',')}` : String(year)
}

export function parseAddress(address: string): Address {
  const [, warYear, war] = /^([^:@/]+)\/(.+)$/.exec(address) ?? []
  if (war) return { year: parseYear(warYear), war }
  const colon = address.indexOf(':')
  if (colon !== -1) {
    // Only these views count, because a few names have a slash in them.
    const [, state, view] = /^(.*?)(?:\/(map|tree|succession))?$/.exec(address.slice(colon + 1))!
    return { year: parseYear(address.slice(0, colon)), state: state || undefined, ...(view && { view: view as View }) }
  }
  const [year, place = ''] = address.split('@')
  const [lng, lat, ...rest] = place.split(',').map((value) => (value.trim() ? Number(value) : NaN))
  const valid = !rest.length && Math.abs(lng) <= 180 && Math.abs(lat) <= 90
  return { year: parseYear(year), place: valid ? [lng, lat] : undefined }
}

/** Reads "1800", "500 BCE", "500 bc" or "-500". Returns undefined for anything else. */
export function parseYear(input: string): number | undefined {
  const match = /^(-?)(\d{1,4})\s*(bce?|ce|ad)?$/i.exec(input.trim())
  if (!match) return
  const [, minus, digits, era = ''] = match
  const before = minus !== '' || /^b/i.test(era)
  const year = before ? -Number(digits) : Number(digits)
  if (year === 0) return
  return Math.min(LAST_YEAR, Math.max(FIRST_YEAR, year))
}
