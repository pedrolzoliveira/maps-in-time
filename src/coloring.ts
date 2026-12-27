import type { Group } from '../data/religions.ts'
import { WORLD_SOURCE } from '../data/world.ts'
import { create, externalLink } from './dom.ts'
import { colorOf, LEVELS, strengthOf, TICKS } from './heat.ts'
import type { Coloring } from './map.ts'
import { formatPeople, otherEstimates, VERY_ROUGH_UNTIL } from './population.ts'
import { GROUPS } from './religions.ts'
import { formatYear } from './timeline.ts'

export const isColoring = (value: string | null | undefined): value is Coloring => value === 'borders' || value === 'population' || value === 'religions'

const colorLabel = (label: string, background: string) => {
  const item = create('li', '')
  const swatch = create('span', 'swatch')
  swatch.style.background = background
  item.append(swatch, label)
  return item
}

/** The buttons that change what the colors of the map show, and what the colors mean. */
export function createColoring(root: HTMLElement, isSmall: boolean, onChange: (coloring: Coloring) => void) {
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-coloring]')]
  const details = root.querySelector('details')!
  const summary = root.querySelector('summary')!
  const legend = root.querySelector<HTMLElement>('.legend')!
  // A phone has no room for both the map and what its colors mean.
  details.open = !isSmall
  for (const button of buttons) button.addEventListener('click', () => onChange(button.dataset.coloring as Coloring))

  return {
    choose(coloring: Coloring) {
      for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.coloring === coloring))
      details.hidden = coloring === 'borders'
    },
    /**
     * How many people lived in the world in a year, which shows even while the key is closed, and what the colors mean.
     * The picture on the map can be of another year.
     */
    population(year: number, world: number, pictured: number) {
      const isVeryRough = year < VERY_ROUGH_UNTIL
      const total = create('span', 'world')
      total.append(create('strong', '', `${formatPeople(world)} people`), create('span', '', `in the world in ${formatYear(year)}`))
      summary.replaceChildren(total)
      const others = otherEstimates(year)
      const doubt = create('p', '')
      if (others) {
        const [lowest, highest] = others.map((people) => formatPeople(people).replace('About ', ''))
        doubt.append(
          ...(isVeryRough ? [create('b', '', 'Very rough estimate.'), ' '] : []),
          `Others say ${lowest === highest ? `about ${lowest}` : `${lowest} to ${highest}`} (`,
          externalLink(WORLD_SOURCE.title, WORLD_SOURCE.url),
          ').',
        )
      }
      const bar = create('div', 'ramp')
      bar.style.background = `linear-gradient(to right, ${Array.from({ length: LEVELS }, (_, level) => `rgb(${colorOf(level).join()})`).join()})`
      const ticks = create('div', 'ramp-ticks')
      for (const density of TICKS) {
        const tick = create('span', '', density.toLocaleString('en'))
        tick.style.left = `${strengthOf(density) * 100}%`
        ticks.append(tick)
      }
      const about = pictured === year ? '' : ` The colors show ${formatYear(pictured)}, the closest estimate.`
      const source = create('p', '', `Estimates from `)
      source.append(externalLink('HYDE 3.3', 'https://doi.org/10.24416/UU01-94FNH0'), ` (CC BY 4.0).${about}`)
      legend.replaceChildren(
        ...(others ? [doubt] : []),
        create('strong', '', 'People per km²'),
        bar,
        ticks,
        create('p', '', 'Blank land had very few people, not none. Click or tap land without a state to count the people around it.'),
        source,
      )
    },
    /** What the colors mean when they show religions. Only those on the map are listed. */
    religions(shown: Set<Group>, hasSeveral: boolean) {
      summary.replaceChildren('Colors')
      const list = create('ul', '')
      list.append(...GROUPS.filter(({ group }) => shown.has(group)).map(({ label, color }) => colorLabel(label, color)))
      const [a, b] = [GROUPS[0].color, GROUPS[1].color]
      if (hasSeveral) list.append(colorLabel('Several listed', `repeating-conic-gradient(${a} 0 25%, ${b} 0 50%) 0 0 / 10px 10px`))
      list.append(colorLabel('No data', '#d5d2c9'))
      legend.replaceChildren(list, ...(hasSeveral ? [create('p', '', 'Where shares are known, each religion has its share of the squares. Elsewhere all have the same, whatever their size.')] : []))
    },
  }
}
