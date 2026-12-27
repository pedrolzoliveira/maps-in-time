import type { Dispute } from '../data/disputes.ts'
import { type Period, wikipediaUrl } from './history.ts'
import { formatRange } from './timeline.ts'

const withoutParentheses = (name: string) => name.replace(/^\(|\)$/g, '')

function create<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = '') {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  return node
}

function externalLink(text: string, url: string) {
  const link = create('a', '', text)
  link.href = url
  link.target = '_blank'
  link.rel = 'noreferrer'
  return link
}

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
  content.append(summary, create('h3', '', 'Who held this place'), list)
  root.replaceChildren(close, content)

  let periods: Period[] = []
  let current: Period | undefined

  function summarize(period: Period, year: number, dispute?: Dispute) {
    const extra = dispute ? [describe(dispute)] : []
    const territory = period.territories.find(({ from, to }) => from <= year && year <= to)
    if (!territory) {
      summary.replaceChildren(
        create('h2', '', dispute?.name ?? 'No state on record'),
        create('p', 'dates', formatRange(period.from, period.to)),
        ...(dispute ? extra : [create('p', '', "The data has no state here for these years. That doesn't mean nobody lived or ruled here.")]),
      )
      return
    }
    const { name, memberOf = [], wiki } = territory
    summary.replaceChildren(create('h2', '', name), create('p', 'dates', formatRange(period.from, period.to)))
    const empires = memberOf.map(withoutParentheses).filter((empire) => empire !== name)
    if (empires.length) summary.append(create('p', '', `Part of: ${empires.join(', ')}`))
    if (wiki) summary.append(externalLink('Read about it on Wikipedia', wikipediaUrl(wiki)))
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
      const button = list.children[index].firstElementChild as HTMLElement
      button.setAttribute('aria-current', 'true')
      // Scrolling only the list, because scrollIntoView can move the whole page on a phone.
      list.scrollTop = button.offsetTop - list.clientHeight / 2
    },

    close() {
      periods = []
      root.hidden = true
    },
  }
}
