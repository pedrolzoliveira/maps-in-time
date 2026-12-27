import type { Correction } from './corrections.ts'

/** The border data ends here. Its last borders are carried forward to `LAST_YEAR`, and then the changes below are made. */
export const SOURCE_ENDS = 2024

/**
 * What changed after the border data ends, and land that an army holds inside another country, which the data misses.
 * Only changes that are large enough for this map are here. data/README.md lists the ones left out.
 * `control.ts` marks the occupied ones and has their sources.
 */
export const RECENT: Correction[] = [
  {
    from: 'Syrian Mujahideen', years: [2025, 2026], to: 'Syrian Arab Republic', land: ['Syrian Mujahideen', 2024],
    why: 'The rebels took over the government of Syria in December 2024. The Kurdish-led northeast, which the data paints as theirs too, agreed to join the state in 2025 and mostly did in 2026.',
  },
  ...([[2022, 2023, 'Ukraine, 2023'], [2024, 2024, 'Ukraine, 2024'], [2025, 2025, 'Ukraine, 2025'], [2026, 2026, 'Ukraine, 2026']] as const).map(
    ([first, last, area]): Correction => ({
      from: 'Ukraine', years: [first, last], to: 'Russian Federation', land: [area, 'drawn'],
      why: 'Russian forces hold this land since the invasion of 2022. The data only gives Crimea to Russia.',
    }),
  ),
  {
    from: 'Syrian Arab Republic', years: [2025, 2026], to: 'State of Israel', land: ['Southwestern Syria, 2025', 'drawn'],
    why: 'Israeli forces moved past the line of 1974 when the Syrian government fell in December 2024.',
  },
  {
    from: 'Lebanon', years: [2026, 2026], to: 'State of Israel', land: ['Southern Lebanon, 2026', 'drawn'],
    why: 'Israeli forces hold a strip along the border since their invasion of March 2026.',
  },
]

/** Pages about a state that became another kind of state after the border data ends. */
export const NEW_PAGES: { name: string; from: number; wiki: string; wikidata: string }[] = [
  { name: 'Syrian Arab Republic', from: 2025, wiki: 'Syria', wikidata: 'Q858' },
]
