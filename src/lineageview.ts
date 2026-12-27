import { create } from './dom.ts'
import type { Entry } from './search.ts'
import type { Lineage, Relative } from './lineage.ts'
import { PALETTE } from './palette.ts'
import { formatRange, formatYear, LAST_YEAR } from './timeline.ts'

const SHORT = 6

export const formatShare = (share: number) => (share < 0.01 ? 'under 1%' : `${Math.round(share * 100)}%`)

function button(text: string, onClick: () => void, className = '') {
  const node = create('button', className, text)
  node.type = 'button'
  node.addEventListener('click', onClick)
  return node
}

/** The list beside the map while a state is followed: its key years, who is on its land now, and who came before and after. */
export function createLineageView(onYear: (year: number) => void) {
  const root = create('div', 'lineage')
  const years = create('div', 'key-years')
  const nowHeading = create('h3', '')
  const now = create('ul', 'holders')
  const rest = create('div', '')
  root.append(
    years,
    create('p', 'tip', 'The dashed line is the land it held at its greatest extent. Move through time to see who held that land.'),
    nowHeading,
    now,
    rest,
  )
  let lineage: Lineage | undefined

  function relatives(list: Relative[], detail: (relative: Relative) => string) {
    const items = create('ol', 'relatives')
    items.append(
      ...list.map((relative) => {
        const row = button('', () => onYear(relative.year))
        row.append(create('span', '', relative.entry.name), create('span', 'range', detail(relative)))
        const item = create('li', '')
        item.append(row)
        return item
      }),
    )
    return items
  }

  function section(title: string, list: Relative[], empty: string) {
    const detail = ({ share, year }: Relative) => `${formatShare(share)} · ${formatYear(year)}`
    const nodes: HTMLElement[] = [create('h3', '', title)]
    if (!list.length) return [...nodes, create('p', 'tip', empty)]
    nodes.push(relatives(list.slice(0, SHORT), detail))
    if (list.length > SHORT) {
      const more = button(`Show ${list.length - SHORT} more`, () => more.replaceWith(relatives(list.slice(SHORT), detail)), 'more')
      nodes.push(more)
    }
    return nodes
  }

  return {
    root,
    open(next: Lineage) {
      lineage = next
      const { entry, greatest, before, after, everyone } = lineage
      const jump = (label: string, year: number) => {
        const node = button('', () => onYear(year))
        node.append(create('span', 'range', label), create('span', '', formatYear(year)))
        return node
      }
      years.replaceChildren(
        jump('Started', entry.from),
        jump('Greatest', greatest),
        entry.to === LAST_YEAR ? jump('Today', LAST_YEAR) : jump('Ended', entry.to),
      )
      const all = create('details', '')
      all.append(
        create('summary', '', `All ${everyone.length} states that were on this land`),
        relatives(everyone, ({ entry }: { entry: Entry }) => formatRange(entry.from, entry.to)),
      )
      rest.replaceChildren(
        create('p', 'tip', 'The lists below give the part of this land that changed hands, and the year around the change.'),
        ...section('Came before', before, 'The data has no state here just before it.'),
        ...section(
          'Came after',
          after,
          entry.to === LAST_YEAR ? 'It still holds this land.' : 'The data has no state here just after it.',
        ),
        ...(everyone.length ? [all] : []),
      )
    },
    update(year: number) {
      if (!lineage) return
      const holders = lineage.holders(year)
      nowHeading.textContent = `On this land in ${formatYear(year)}`
      now.replaceChildren(
        ...holders.slice(0, SHORT).map(({ name, share, color }) => {
          const item = create('li', '')
          const swatch = create('span', 'swatch')
          swatch.style.background = PALETTE[color]
          item.append(swatch, create('span', '', name), create('span', 'range', formatShare(share)))
          return item
        }),
      )
      if (holders.length > SHORT) now.append(create('li', 'range', `and ${holders.length - SHORT} more`))
      if (!holders.length) now.append(create('li', 'range', 'No state on record'))
    },
  }
}
