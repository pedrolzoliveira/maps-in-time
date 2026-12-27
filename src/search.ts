import { ALIASES, COUNTRY_WORDS } from '../data/aliases.ts'
import type { State } from './empires.ts'
import { LAST_YEAR } from './timeline.ts'

/** A state or empire and the years it was on the map. A name that returns after a long absence gets a second entry. */
export interface Entry {
  name: string
  from: number
  to: number
  /** Positions of its territories in the data, earliest first. */
  territories: number[]
}

export interface Result {
  entry: Entry
  /** Why it was found, when the name alone doesn't show it. */
  hint?: string
  /** How good the match is, from 0 for the exact name. */
  rank: number
}

const LONG_ABSENCE = 100

/** Drops accents, apostrophes and punctuation, so that "sao tome" finds "São Tomé". */
export const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\p{M}'’‘ʻʼ]/gu, '')
    .replaceAll('đ', 'd')
    .replaceAll('ł', 'l')
    .replaceAll('ø', 'o')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

const withoutNote = (title: string) => title.replaceAll('_', ' ').replace(/\s*\(.*\)$/, '')
const withoutParentheses = (name: string) => name.replace(/^\(|\)$/g, '')

export function toEntries(territories: State[]): Entry[] {
  const entries: Entry[] = []
  const latest = new Map<string, Entry>()
  const order = territories.map((_, index) => index).sort((a, b) => territories[a].from - territories[b].from)
  for (const index of order) {
    const { name: own, empire = own, from, to } = territories[index]
    for (const name of new Set([empire, own])) {
      const entry = latest.get(name)
      if (entry && from - entry.to <= LONG_ABSENCE) {
        entry.to = Math.max(entry.to, to)
        entry.territories.push(index)
      } else {
        const added = { name, from, to, territories: [index] }
        entries.push(added)
        latest.set(name, added)
      }
    }
  }
  return entries
}

/** The state with a name. A name that returns after a long absence is another state, so the closest one in time is meant. */
export function closestEntry(entries: Entry[], name: string, year: number): Entry | undefined {
  const distance = ({ from, to }: Entry) => Math.max(from - year, year - to, 0)
  const named = entries.filter((entry) => entry.name === name)
  return named.length ? named.reduce((a, b) => (distance(b) < distance(a) ? b : a)) : undefined
}

/** Builds a search over every name in the data. */
export function createSearch(territories: State[]): (query: string) => Result[] {
  const term = (text: string) => {
    const key = normalize(text)
    return { text, key, words: key.split(' ') }
  }
  const terms = (texts: string[]) => [...new Set(texts)].map(term)
  const indexed = toEntries(territories).map((entry) => {
    const rows = entry.territories.map((index) => territories[index])
    const name = term(entry.name)
    return {
      entry,
      name,
      aliases: terms([
        ...(ALIASES[entry.name] ?? []),
        ...rows.flatMap(({ name, wiki }) => (wiki && name === entry.name ? [withoutNote(wiki)] : [])),
      ]),
      countries: terms(name.words.flatMap((word) => COUNTRY_WORDS[word] ?? [])),
      empires: terms(
        rows
          .filter((row) => row.name === entry.name)
          .flatMap(({ empire, memberOf = [] }) => [...(empire ? [empire] : []), ...memberOf.map(withoutParentheses)])
          .filter((empire) => empire !== entry.name),
      ),
    }
  })

  return (query) => {
    const key = normalize(query)
    if (!key) return []
    const words = key.split(' ')
    // Matching the start of words keeps "uk" from finding "Ryukyu Kingdom".
    const matches = (term: { words: string[] }) =>
      words.every((word) => term.words.some((part) => part.startsWith(word)))

    const ranked: Result[] = []
    for (const { entry, name, aliases, countries, empires } of indexed) {
      // "Germany" is first of all the Germany of today, and then its earlier states.
      const today = entry.to === LAST_YEAR ? aliases.find((alias) => alias.key === key) : undefined
      const alias = [...aliases, ...countries].find(matches)
      const empire = empires.find(matches)
      if (name.key === key) ranked.push({ entry, rank: 0 })
      else if (today) ranked.push({ entry, rank: 1, hint: matches(name) ? undefined : today.text })
      else if (name.key.startsWith(key)) ranked.push({ entry, rank: 2 })
      else if (matches(name)) ranked.push({ entry, rank: 3 })
      else if (alias) ranked.push({ entry, rank: 4, hint: alias.text })
      else if (empire) ranked.push({ entry, rank: 5, hint: `Part of ${empire.text}` })
    }
    // Equally good matches stay in the order of history, because the sort is stable.
    return ranked.sort((a, b) => a.rank - b.rank)
  }
}
