import { yearAfter } from './timeline.ts'

/** More pictures than this would take a phone too long to make, and make a file too large to send. */
const MOST = 300
/** How long all of a short GIF plays, the shortest and longest that one picture stays, and how long the last one does. */
const [WHOLE_MS, LEAST_MS, MOST_MS, LAST_MS] = [12_000, 100, 800, 2500]

/** Little is known about early years, so they go by faster. */
const paceAt = (year: number) => (year < -1000 ? 50 : year < 1500 ? 10 : year < 1800 ? 5 : 1)

function yearsAt(from: number, to: number, pace: number): number[] {
  const years = [from]
  for (;;) {
    const year = years.at(-1)!
    const step = Math.max(1, Math.round(paceAt(year) * pace))
    // Round years, such as 1750 and 1755, whatever the first year is. There is no year 0.
    const next = step === 1 ? yearAfter(year) : (Math.floor(year / step) + 1) * step || 1
    if (next >= to) break
    years.push(next)
  }
  return to > from ? [...years, to] : years
}

/** The years that a GIF has a picture of: all of them if they fit, and otherwise more of them the later they are. */
export function gifYears(from: number, to: number): number[] {
  for (const pace of [1 / 50, 1 / 25, 1 / 10, 1 / 5, 1 / 2, 1, 2]) {
    const years = yearsAt(from, to, pace)
    if (years.length <= MOST) return years
  }
  return yearsAt(from, to, 4)
}

/** How long each picture stays, in milliseconds. */
export function gifDelays(count: number): number[] {
  // GIFs count in hundredths of a second.
  const each = Math.round(Math.min(MOST_MS, Math.max(LEAST_MS, WHOLE_MS / count)) / 10) * 10
  return Array.from({ length: count }, (_, i) => (i === count - 1 ? LAST_MS : each))
}
