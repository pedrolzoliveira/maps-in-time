import { create } from './dom.ts'
import type { Lineage, Occupant } from './lineage.ts'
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

  function relatives(list: Occupant[], detail: (relative: Occupant) => string) {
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

  /** Shows the largest states, and the whole list on request. */
  function expandable(largest: Occupant[], whole: Occupant[], detail: (relative: Occupant) => string) {
    const box = create('div', '')
    const show = (open: boolean) => {
      box.replaceChildren(relatives(open ? whole : largest, detail))
      if (whole.length <= largest.length) return
      const toggle = button(open ? 'Show only the largest' : `Show all ${whole.length}`, () => {
        show(!open)
        box.querySelector<HTMLElement>('.more')!.focus({ preventScroll: true })
      }, 'more')
      toggle.setAttribute('aria-expanded', String(open))
      box.append(toggle)
    }
    show(false)
    return box
  }

  function section(title: string, list: Occupant[], empty: string) {
    const detail = ({ share, year }: Occupant) => `${formatShare(share)} · ${formatYear(year)}`
    return [
      create('h3', '', title),
      list.length ? expandable(list.slice(0, SHORT), list, detail) : create('p', 'tip', empty),
    ]
  }

  let allHolders = false
  let shownYear: number | undefined
  function showHolders(year: number) {
    if (!lineage) return
    shownYear = year
    const holders = lineage.holders(year)
    nowHeading.textContent = `On this land in ${formatYear(year)}`
    now.replaceChildren(
      ...(allHolders ? holders : holders.slice(0, SHORT)).map(({ name, share, color }) => {
        const item = create('li', '')
        const swatch = create('span', 'swatch')
        swatch.style.background = PALETTE[color]
        item.append(swatch, create('span', '', name), create('span', 'range', formatShare(share)))
        return item
      }),
    )
    if (!holders.length) now.append(create('li', 'range', 'No state on record'))
    moreHolders.hidden = holders.length <= SHORT
    moreHolders.textContent = allHolders ? 'Show only the largest' : `Show all ${holders.length}`
    moreHolders.setAttribute('aria-expanded', String(allHolders))
  }
  const moreHolders = button('', () => {
    allHolders = !allHolders
    showHolders(shownYear!)
  }, 'more')
  now.after(moreHolders)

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
      allHolders = false
      const largest = new Set([...everyone].sort((a, b) => b.share - a.share).slice(0, SHORT))
      const all = [
        create('h3', '', 'On this land over time'),
        create('p', 'tip', 'The states that held the most of it, in order of appearance, with the largest part each one held.'),
        expandable(
          everyone.filter((state) => largest.has(state)),
          everyone,
          ({ entry, share }) => `${formatShare(share)} · ${formatRange(entry.from, entry.to)}`,
        ),
      ]
      rest.replaceChildren(
        create('p', 'tip', 'The lists below give the part of this land that changed hands, and the year around the change.'),
        ...section('Came before', before, 'The data has no state here just before it.'),
        ...section(
          'Came after',
          after,
          entry.to === LAST_YEAR ? 'It still holds this land.' : 'The data has no state here just after it.',
        ),
        ...(everyone.length ? all : []),
      )
    },
    update: showHolders,
  }
}
