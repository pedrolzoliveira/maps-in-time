/** The heat map covers these latitudes, because hardly anyone lives beyond them. */
export const [NORTH, SOUTH] = [78, -57]

/** People per km², from the emptiest land in the pictures to the most crowded. Each step up multiplies, because cities are thousands of times denser. */
export const [LEAST, MOST] = [0.003, 30000]

/** The pictures only hold levels, and get their colors here. */
export const LEVELS = 70

/** Where a density is between the least and the most, from 0 to 1. Below 0 it is not in the pictures. */
export const strengthOf = (density: number) => Math.log(density / LEAST) / Math.log(MOST / LEAST)

/** The density that a level starts at. */
export const densityOf = (level: number) => LEAST * (MOST / LEAST) ** (level / LEVELS)

/** The levels that get a color. Land below them stays blank, and all above them has the strongest color. */
export interface Scale {
  from: number
  to: number
}
/** From 0.3 to about 19,000 people per km². Hardly any place is more crowded than that. */
export const USUAL_SCALE: Scale = { from: 20, to: 68 }
/** The colors cover at least a tenfold difference. */
export const NARROWEST = 10

/**
 * People per km² and their colors, which get steadily darker, so that they can be told apart without seeing red or green.
 * From red on they turn to blue, so that cities stand out from the crowded land around them.
 */
const RAMP: [density: number, color: [number, number, number]][] = [
  [0.3, [253, 240, 192]], [4, [251, 212, 120]], [20, [246, 165, 72]], [70, [232, 106, 53]],
  [200, [210, 60, 64]], [600, [173, 51, 128]], [2500, [65, 37, 143]], [19000, [10, 7, 38]],
]
const FAINTEST = RAMP[0][0]
const STOPS = RAMP.map(([density, color]) => [Math.log(density / FAINTEST) / Math.log(RAMP.at(-1)![0] / FAINTEST), color] as const)

/** A color of the ramp, from 0 for the faintest to 1 for the strongest. */
function rampAt(strength: number): [number, number, number] {
  const next = Math.max(1, STOPS.findIndex(([stop], i) => i === STOPS.length - 1 || stop >= strength))
  const [[low, before], [high, after]] = [STOPS[next - 1], STOPS[next]]
  const passed = Math.min(1, (strength - low) / (high - low))
  return before.map((value, i) => Math.round(value + (after[i] - value) * passed)) as [number, number, number]
}

/** The colors of a scale, one for each of its levels. Another scale stretches or squeezes the same colors. */
export const colorsOf = ({ from, to }: Scale) => Array.from({ length: to - from }, (_, level) => rampAt(level / (to - from - 1)))

/** The bytes of colors, in the order that this device reads them as one number. The first is for blank land. */
export function packedColors(scale: Scale): Uint32Array {
  const colors = colorsOf(scale)
  return new Uint32Array(new Uint8Array([0, 0, 0, 0, ...colors.flatMap((color) => [...color, 255])]).buffer)
}

/** Densities to write below the colors: 1, 10, 100, and also 3, 30 and so on where there is room. */
export function ticksOf({ from, to }: Scale): number[] {
  const steps = to - from > 25 ? [1] : [1, 3]
  // A little room, because levels are not exact numbers.
  const [least, most] = [densityOf(from) * 0.99, densityOf(to) * 1.01]
  return [-3, -2, -1, 0, 1, 2, 3, 4]
    .flatMap((power) => steps.map((step) => Number((step * 10 ** power).toPrecision(1))))
    .filter((density) => density >= least && density <= most)
}

export const formatDensity = (density: number) => density.toLocaleString('en', { maximumSignificantDigits: 2 })

/** A scale in the address of the page, in people per km²: "0.03-300". */
export const formatScale = ({ from, to }: Scale) => [from, to].map((level) => Number(densityOf(level).toPrecision(2))).join('-')

export function parseScale(text: string): Scale | undefined {
  const [, ...densities] = /^(\d*\.?\d+)-(\d*\.?\d+)$/.exec(text) ?? []
  const [from, to] = densities.map((density) => Math.max(0, Math.min(LEVELS, Math.round(strengthOf(Number(density)) * LEVELS))))
  return to - from >= NARROWEST ? { from, to } : undefined
}

/** The closest year that has a picture. */
export const closestYear = (years: number[], year: number) =>
  years.reduce((best, other) => (Math.abs(other - year) < Math.abs(best - year) ? other : best))
