import type { Population } from './population.ts'

/** The two sets of estimates of how many people lived where. HYDE is shown unless a visitor chooses the other. */
export const SOURCES = ['hyde', 'stadester'] as const
export type SourceId = (typeof SOURCES)[number]

export interface Source {
  name: string
  url: string
  license: string
  /** What to know before comparing it with the other one. */
  about: string
  /** Where its files are, in the folder of the data. */
  folder: string
}

export const ESTIMATES: Record<SourceId, Source> = {
  hyde: {
    name: 'HYDE 3.3',
    url: 'https://doi.org/10.24416/UU01-94FNH0',
    license: 'CC BY 4.0',
    about: 'Made at Utrecht University and widely used in research.',
    folder: '',
  },
  stadester: {
    name: 'Stadestér 1.0',
    url: 'https://zenodo.org/records/17180328',
    license: 'MIT',
    about: 'A newer second opinion, partly built on HYDE and less checked. It has more people in the Americas in 1500, but Europe grows during the Black Death.',
    folder: 'stadester/',
  },
}

/** A source with its numbers. */
export interface Estimates extends Source {
  id: SourceId
  population: Population
  /** The years that have a picture of where people lived. */
  heatYears: number[]
}

/** The source named in the address of the page. */
export const parseSource = (text: string | null): SourceId => SOURCES.find((id) => id === text) ?? 'hyde'
