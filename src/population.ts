import { WORLD_ESTIMATES } from '../data/world.ts'
import type { State } from './empires.ts'

/** How many people lived inside the borders on the map, estimated for some years. */
export interface Population {
  /** The years of the estimates, in order. */
  years: number[]
  /** How many people lived in the whole world. */
  world: number[]
  /** For each territory of the border data, the position of its first year, then its people in that year and the next ones. */
  people: number[][]
}

export interface Count {
  people: number
  /** The part of everyone in the world, from 0 to 1. */
  share: number
  /** The year of the estimate. */
  year: number
}

/** Reads a year between two estimates, as steady growth. */
export function between(years: number[], counts: number[], first: number, year: number): number {
  const after = years.findIndex((known, step) => step >= first && known >= year)
  if (after === -1) return counts[years.length - 1 - first]
  const later = counts[after - first]
  if (after === first || years[after] === year) return later
  const earlier = counts[after - 1 - first]
  const passed = (year - years[after - 1]) / (years[after] - years[after - 1])
  return earlier && later ? earlier * (later / earlier) ** passed : earlier + (later - earlier) * passed
}

/** Counts the people of several territories in a year. Years after the last estimate keep it. */
export function countPeople({ years, world, people }: Population, territories: State[], year: number): Count | undefined {
  const known = territories.filter(({ row }) => row !== undefined && people[row])
  if (!known.length) return
  const total = known.reduce((sum, { row }) => {
    const [first, ...counts] = people[row!]
    return sum + between(years, counts, first, year)
  }, 0)
  // The smallest islands are missing from the estimates.
  if (total < 1) return
  return { people: total, share: total / between(years, world, 0, year), year: Math.min(year, years.at(-1)!) }
}

/** How many people lived in the whole world, estimated. */
export const countWorld = ({ years, world }: Population, year: number) => between(years, world, 0, year)

/** The lowest and highest that others estimate for the whole world. Nothing after 1950, when they start to agree. */
export function otherEstimates(year: number): [lowest: number, highest: number] | undefined {
  const years = WORLD_ESTIMATES.map(([known]) => known)
  if (year > years.at(-1)!) return
  const [lowest, highest] = [1, 2].map((column) => between(years, WORLD_ESTIMATES.map((row) => row[column] * 1e6), 0, year))
  return [lowest, highest]
}

/** Until this year there were hardly any counts of people, and estimates differ the most. */
export const VERY_ROUGH_UNTIL = 1700

/** The estimates are rough, so they are told in two digits, such as "About 21 million". */
export function formatPeople(people: number): string {
  if (people < 1000) return 'Fewer than 1,000'
  const rounded = Number(people.toPrecision(2))
  const [size, word] = rounded >= 1e9 ? [1e9, ' billion'] : rounded >= 1e6 ? [1e6, ' million'] : [1, '']
  return `About ${(rounded / size).toLocaleString('en')}${word}`
}
