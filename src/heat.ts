/** The heat map covers these latitudes, because hardly anyone lives beyond them. */
export const [NORTH, SOUTH] = [78, -57]

/** People per km², from the faintest color to the strongest. Each step up multiplies, because cities are thousands of times denser. */
export const [LEAST, MOST] = [0.3, 3000]
export const TICKS = [1, 10, 100, 1000]

/** From light to dark in one hue. */
const RAMP: [number, number, number][] = [[246, 222, 192], [240, 184, 135], [225, 134, 84], [194, 80, 48], [146, 38, 28], [84, 12, 20]]
export const LEVELS = 20

/** The color of a level, from 0 to LEVELS - 1. */
export function colorOf(level: number): [number, number, number] {
  const at = (level / (LEVELS - 1)) * (RAMP.length - 1)
  const low = Math.min(RAMP.length - 2, Math.floor(at))
  return RAMP[low].map((value, i) => Math.round(value + (RAMP[low + 1][i] - value) * (at - low))) as [number, number, number]
}

/** Where a density is between the faintest color and the strongest, from 0 to 1. Below 0 it is not shown. */
export const strengthOf = (density: number) => Math.log(density / LEAST) / Math.log(MOST / LEAST)

/** The closest year that has a picture. */
export const closestYear = (years: number[], year: number) =>
  years.reduce((best, other) => (Math.abs(other - year) < Math.abs(best - year) ? other : best))
