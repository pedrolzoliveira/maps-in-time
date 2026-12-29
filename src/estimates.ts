import type { Population } from './population.ts'

/** The two sets of estimates of how many people lived where. HYDE is shown unless a visitor chooses the other. */
export const SOURCES = ['hyde', 'stadester'] as const
export type SourceId = (typeof SOURCES)[number]

export interface Source {
  name: string
  url: string
  license: string
  /** Who made it and how, in the same plain words for each. */
  about: string
  /** Where its files are, in the folder of the data. */
  folder: string
}

export const ESTIMATES: Record<SourceId, Source> = {
  hyde: {
    name: 'HYDE 3.3',
    url: 'https://doi.org/10.24416/UU01-94FNH0',
    license: 'CC BY 4.0',
    about: 'By Kees Klein Goldewijk and others at Utrecht University. Combines historical population estimates with a model of where people lived.',
    folder: '',
  },
  stadester: {
    name: 'Stadestér 1.0',
    url: 'https://zenodo.org/records/17180328',
    license: 'MIT',
    about: 'By Vis Tacitus and Aust Kätzchen. Combines the populations of cities with estimates from HYDE and others.',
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
