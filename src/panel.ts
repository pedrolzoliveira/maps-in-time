import type { Satellite, Source } from '../data/control.ts'
import type { Dispute } from '../data/disputes.ts'
import type { OccupationShape } from '../scripts/data/control.ts'
import { statusOf, withArticle } from './control.ts'
import { create, externalLink } from './dom.ts'
import type { Period } from './history.ts'
import { createPreview } from './preview.ts'
import type { Lineage } from './lineage.ts'
import { createLineageView } from './lineageview.ts'
import { formatRange, formatYear, type View } from './timeline.ts'

const withoutParentheses = (name: string) => name.replace(/^\(|\)$/g, '')

/** Facts about a place that the borders alone don't show, with where they come from. */
function noteBox(title: string, facts: [term: string, text: string][], note: string | undefined, sources: Source[]) {
  const box = create('div', 'note')
  box.append(create('strong', '', title))
  if (facts.length) {
    const list = create('dl', '')
    for (const [term, text] of facts) list.append(create('dt', '', term), create('dd', '', text))
    box.append(list)
  }
  if (note) box.append(create('p', '', note))
  const links = create('p', '', 'Sources: ')
  sources.forEach(({ title, url }, i) => links.append(i ? ', ' : '', externalLink(title, url)))
  box.append(links)
  return box
}

/** What else is known about the selected place or state in the chosen year. */
export interface Status {
  dispute?: Dispute
  /** The occupation of the selected place. */
  occupation?: OccupationShape
  /** Every land the selected state occupied. */
  occupations: OccupationShape[]
  /** Countries that depended on the selected state. */
  satellites: Satellite[]
  /** Set when the selected state depended on another one. */
  satellite?: Satellite
}

const names = (list: string[]) => [...new Set(list)].join(', ')

function describe({ dispute, occupation, occupations, satellites, satellite }: Status): HTMLElement[] {
  const boxes: HTMLElement[] = []
  if (dispute) {
    const { name, heldBy, claimedBy, note, sources } = dispute
    boxes.push(noteBox(`${name} is disputed`, [['Held by', heldBy], ['Claimed by', claimedBy]], note, sources))
  }
  if (occupation) {
    const { name, owner, note, sources } = occupation
    boxes.push(noteBox(`${name}: ${statusOf(occupation)}`, [['Land of', owner]], note, sources))
  }
  if (satellite) {
    const { patronName, from, to, note, sources } = satellite
    boxes.push(noteBox(`Depended on ${withArticle(patronName)}, ${formatRange(from, to)}`, [], note, sources))
  }
  const others = occupations.filter(({ name }) => name !== occupation?.name)
  if (others.length || satellites.length) {
    const box = create('div', 'note')
    if (others.length) {
      box.append(create('strong', '', occupation ? 'Also held, but not its own' : 'Held, but not its own'))
      box.append(create('p', '', `${names(others.map(({ name }) => name))} (striped on the map)`))
    }
    if (satellites.length) {
      box.append(create('strong', '', 'Satellite states'))
      box.append(create('p', '', `${names(satellites.map(({ state }) => state))} (dashed line on the map)`))
    }
    boxes.push(box)
  }
  return boxes
}

/** What the panel is about when a state is selected instead of a place. */
export interface StateView {
  name: string
  /** Switches to the story of a place in the state. Missing if the state came from a link. */
  onPlace?: () => void
  view?: View
  /** Changes how the state is shown. */
  onView: (view?: View) => void
  /** Present when the state is followed on the map. */
  lineage?: Lineage
}

const TABS: [label: string, view?: View][] = [['About'], ['On the map', 'map'], ['Family tree', 'tree']]

/**
 * The story of one place: who holds it in the chosen year, and everyone who held it before and after.
 * Or of one state: what it is, and the years it is on the map.
 */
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
  const heading = create('h3', '')
  const placeButton = create('button', 'to-place', 'Who held this spot over time?')
  placeButton.type = 'button'
  placeButton.addEventListener('click', () => state?.onPlace?.())
  const tip = create('p', 'tip')
  tip.append(
    create('span', 'mouse', 'You can also right-click any spot on the map.'),
    create('span', 'touch', 'You can also press and hold any spot on the map.'),
  )
  const tabs = create('div', 'views')
  tabs.setAttribute('role', 'group')
  tabs.setAttribute('aria-label', 'Ways to see this state')
  const tabButtons = TABS.map(([label, view]) => {
    const button = create('button', '', label)
    button.type = 'button'
    button.addEventListener('click', () => state?.onView(view))
    return button
  })
  tabs.append(...tabButtons)
  const lineageView = createLineageView(onYear)
  const treeNote = create('div', 'tree-note')
  treeNote.append(
    create('p', '', 'States that held this land earlier are on the left, and later ones are on the right. A thicker line means more land.'),
    create('p', '', 'Click a state to grow its branch. Click Map to follow it on the map.'),
    create('p', 'tip', 'States are linked by shared land, so conquerors and neighbours appear too. Occupied land since 1900 is left out.'),
  )
  content.append(summary, tabs, lineageView.root, treeNote, preview.root, placeButton, tip, heading, list)
  root.replaceChildren(close, content)

  let state: StateView | undefined
  let periods: Period[] = []
  let current: Period | undefined

  function scrollToCurrent() {
    const button = list.querySelector<HTMLElement>('[aria-current]')
    // Scrolling only the list, because scrollIntoView can move the whole page on a phone.
    if (button) list.scrollTop = button.offsetTop - list.clientHeight / 2
  }

  function summarizeAbsent(name: string, year: number) {
    preview.show(periods[0].territories[0].wiki)
    summary.replaceChildren(create('h2', '', name), create('p', 'dates', `Not on the map in ${formatYear(year)}`))
  }

  function summarize(period: Period, year: number, status: Status) {
    const { dispute } = status
    const extra = describe(status)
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
    open(next: Period[], view?: StateView) {
      periods = next
      state = view
      heading.textContent = state ? 'Years on the map' : 'Who held this place'
      tabs.hidden = !state
      TABS.forEach(([, view], i) => tabButtons[i].setAttribute('aria-pressed', String(view === state?.view)))
      const about = !state?.view
      lineageView.root.hidden = state?.view !== 'map'
      treeNote.hidden = state?.view !== 'tree'
      content.classList.toggle('viewing', !about)
      heading.hidden = list.hidden = !about
      placeButton.hidden = tip.hidden = !about || !state?.onPlace
      if (state?.lineage) lineageView.open(state.lineage)
      content.scrollTop = 0
      current = undefined
      list.replaceChildren(
        ...periods.map((period) => {
          const button = create('button', period.name ? '' : 'gap')
          button.type = 'button'
          button.append(create('span', 'range', formatRange(period.from, period.to)))
          if (!state) button.append(create('span', '', period.name ?? 'No state on record'))
          button.addEventListener('click', () => onYear(period.from))
          const item = create('li', '')
          item.append(button)
          return item
        }),
      )
      root.hidden = false
    },

    update(year: number, status: Status) {
      const index = periods.findIndex(({ from, to }) => from <= year && year <= to)
      const period: Period | undefined = periods[index]
      if (state?.view === 'map') lineageView.update(year)
      if (period) summarize(period, year, status)
      else if (state) summarizeAbsent(state.name, year)
      if (period === current) return
      current = period
      list.querySelector('[aria-current]')?.removeAttribute('aria-current')
      if (!period) return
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
