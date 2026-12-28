/** The heat map covers these latitudes, because hardly anyone lives beyond them. */
export const [NORTH, SOUTH] = [78, -57]

/** People per km², from the faintest color to the strongest. Each step up multiplies, because cities are thousands of times denser. */
export const [LEAST, MOST] = [0.3, 3000]
export const TICKS = [1, 10, 100, 1000]

export const LEVELS = 20

/** Where a density is between the faintest color and the strongest, from 0 to 1. Below 0 it is not shown. */
export const strengthOf = (density: number) => Math.log(density / LEAST) / Math.log(MOST / LEAST)

/** People per km² and their color. These change fastest where most people live, so that the growth since 1800 shows. */
const RAMP: [density: number, color: [number, number, number]][] = [
  [LEAST, [252, 236, 184]], [4, [248, 200, 104]], [20, [238, 138, 60]], [70, [212, 62, 48]],
  [200, [160, 24, 92]], [600, [88, 26, 124]], [MOST, [22, 10, 54]],
]

/** The color of a level, from 0 to LEVELS - 1. After a change here, the pictures need new colors too: `npm run data:heat`. */
export function colorOf(level: number): [number, number, number] {
  const strength = level / (LEVELS - 1)
  const next = Math.max(1, RAMP.findIndex(([density], i) => i === RAMP.length - 1 || strengthOf(density) >= strength))
  const [[low, before], [high, after]] = [RAMP[next - 1], RAMP[next]]
  const passed = Math.min(1, (strength - strengthOf(low)) / (strengthOf(high) - strengthOf(low)))
  return before.map((value, i) => Math.round(value + (after[i] - value) * passed)) as [number, number, number]
}

/** The closest year that has a picture. */
export const closestYear = (years: number[], year: number) =>
  years.reduce((best, other) => (Math.abs(other - year) < Math.abs(best - year) ? other : best))
