import type { Land } from './control.ts'

/**
 * Years when the border data paints a country as part of another one although it was a country of its own, or
 * had already become free. The land goes to the state it belonged to.
 */
export interface Correction {
  /** Who holds it in the border data. */
  from: string
  years: [from: number, to: number]
  /** The state it goes to. */
  to: string
  /** Where the outline of that land comes from. */
  land: Land
  why: string
}

export const CORRECTIONS: Correction[] = [
  {
    from: 'Empire of Japan', years: [1920, 1923], to: 'Kuomintang', land: ['Kuomintang', 1919],
    why: 'Japan did not hold Fujian in these years.',
  },
  {
    from: 'Communist Party of China', years: [1938, 1939], to: 'Republic of China', land: ['Republic of China', 1937],
    why: 'Xinjiang was a province of the Republic of China, although its governor relied on Soviet support.',
  },
  {
    from: 'Union of Soviet Socialist Republics', years: [1940, 1942], to: 'Republic of China', land: ['Republic of China', 1937],
    why: 'Xinjiang was a province of the Republic of China, although its governor relied on Soviet support.',
  },
  {
    from: 'Nazi Germany', years: [1941, 1943], to: 'Italian Africa', land: ['Kingdom of Libya', 1953],
    why: 'Libya was an Italian colony, where German troops fought as an ally of Italy.',
  },
  {
    from: 'Union of Soviet Socialist Republics', years: [1945, 1946], to: 'Czechoslovakia', land: ['Czechoslovakia', 1947],
    why: 'Czechoslovakia had its own government again from May 1945, and Soviet troops left that year.',
  },
  {
    from: 'Union of Soviet Socialist Republics', years: [1969, 1991], to: 'Czechoslovakia', land: ['Czechoslovakia', 1968],
    why: 'Czechoslovakia stayed a separate country and UN member after the invasion of 1968.',
  },
  {
    from: 'Union of Soviet Socialist Republics', years: [1945, 1952], to: 'Republic of Poland', land: ['Republic of Poland', 1953],
    why: 'Poland had its own government from 1945 and was a founding member of the UN.',
  },
  {
    from: 'United States of America', years: [1967, 1972], to: 'Republic of Vietnam', land: ['Republic of Vietnam', 1966],
    why: 'American troops fought as an ally of South Vietnam, which stayed a separate country.',
  },
  {
    from: 'Republic of Indonesia', years: [2000, 2005], to: 'East Timor', land: ['East Timor', 2006],
    why: 'Indonesia left in 1999. The UN ran East Timor until its independence in 2002.',
  },
  {
    from: 'United States of America', years: [2006, 2013], to: 'Republic of Iraq', land: ['Republic of Iraq', 2014],
    why: 'Iraq had its own government again from June 2004, and American troops left in 2011.',
  },
  {
    from: 'State of Israel', years: [2007, 2013], to: 'Lebanon', land: ['Lebanon', 2014],
    why: 'Israeli troops left southern Lebanon in 2006.',
  },
  {
    from: 'Republic of Armenia', years: [2024, 2024], to: 'Republic of Azerbaijan', land: ['Azerbaijan', 'today'],
    why: 'Azerbaijan took the rest of Nagorno-Karabakh in September 2023.',
  },
]
