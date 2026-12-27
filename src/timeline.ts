export const FIRST_YEAR = -3400
export const LAST_YEAR = 2024
export const START_YEAR = 1800

/** The years when at least one border or name changes, in order. */
export function changeYears(ranges: { from: number; to: number }[]): number[] {
  const years = new Set<number>()
  for (const { from, to } of ranges) {
    years.add(from)
    // The year after a range ends is when the territory disappears. There is no year 0.
    years.add(to === -1 ? 1 : to + 1)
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
