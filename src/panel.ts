import type { Dispute } from '../data/disputes.ts'
import { create, externalLink } from './dom.ts'
import type { Period } from './history.ts'
import { createPreview } from './preview.ts'
import { formatRange } from './timeline.ts'

const withoutParentheses = (name: string) => name.replace(/^\(|\)$/g, '')

function describe({ name, heldBy, claimedBy, note, sources }: Dispute) {
  const box = create('div', 'dispute')
  const facts = create('dl', '')
  facts.append(create('dt', '', 'Held by'), create('dd', '', heldBy))
  facts.append(create('dt', '', 'Claimed by'), create('dd', '', claimedBy))
  const links = create('p', '', 'Sources: ')
  sources.forEach(({ title, url }, i) => links.append(i ? ', ' : '', externalLink(title, url)))
  box.append(create('strong', '', `${name} is disputed`), facts, create('p', '', note), links)
  return box
}

/** The story of one place: who holds it in the chosen year, and everyone who held it before and after. */
export function createPanel(root: HTMLElement, onYear: (year: number) => void, onClose: () => void) {
  const content = create('div', 'content')
  const summary = create('div', 'summary')
  summary.setAttribute('aria-live', 'polite')
  const list = create('ol', 'periods')
  const close = create('button', 'close', '×')
  close.type = 'button'
  close.setAttribute('aria-label', 'Close')
  close.addEventListener('click', onClose)
  const preview = createPreview(() => scrollToCurrent())
  content.append(summary, preview.root, create('h3', '', 'Who held this place'), list)
  root.replaceChildren(close, content)

  let periods: Period[] = []
  let current: Period | undefined

  function scrollToCurrent() {
    const button = list.querySelector<HTMLElement>('[aria-current]')
    // Scrolling only the list, because scrollIntoView can move the whole page on a phone.
    if (button) list.scrollTop = button.offsetTop - list.clientHeight / 2
  }

  function summarize(period: Period, year: number, dispute?: Dispute) {
    const extra = dispute ? [describe(dispute)] : []
    const territory = period.territories.find(({ from, to }) => from <= year && year <= to)
    preview.show(territory?.wiki)
    if (!territory) {
      summary.replaceChildren(
        create('h2', '', dispute?.name ?? 'No state on record'),
        create('p', 'dates', formatRange(period.from, period.to)),
        ...(dispute ? extra : [create('p', '', "The data has no state here for these years. That doesn't mean nobody lived or ruled here.")]),
      )
      return
    }
    const { name, memberOf = [] } = territory
    summary.replaceChildren(create('h2', '', name), create('p', 'dates', formatRange(period.from, period.to)))
    const empires = memberOf.map(withoutParentheses).filter((empire) => empire !== name)
    if (empires.length) summary.append(create('p', '', `Part of: ${empires.join(', ')}`))
    summary.append(...extra)
  }

  return {
    open(next: Period[]) {
      periods = next
      current = undefined
      list.replaceChildren(
        ...periods.map((period) => {
          const button = create('button', period.name ? '' : 'gap')
          button.type = 'button'
          button.append(
            create('span', 'range', formatRange(period.from, period.to)),
            create('span', '', period.name ?? 'No state on record'),
          )
          button.addEventListener('click', () => onYear(period.from))
          const item = create('li', '')
          item.append(button)
          return item
        }),
      )
      root.hidden = false
    },

    update(year: number, dispute?: Dispute) {
      const index = periods.findIndex(({ from, to }) => from <= year && year <= to)
      if (index === -1) return
      const period = periods[index]
      summarize(period, year, dispute)
      if (period === current) return
      current = period
      list.querySelector('[aria-current]')?.removeAttribute('aria-current')
      list.children[index].firstElementChild!.setAttribute('aria-current', 'true')
      scrollToCurrent()
    },

    close() {
      periods = []
      preview.show()
      root.hidden = true
    },
  }
}
