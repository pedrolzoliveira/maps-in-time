import type { Satellite, Source as Link } from '../data/control.ts'
import type { Basis, Dispute } from '../data/disputes.ts'
import { EMPIRES } from '../data/empires.ts'
import type { ClaimShape } from '../scripts/data/claims.ts'
import type { OccupationShape } from '../scripts/data/control.ts'
import { listNames } from './claims.ts'
import { statusOf, withArticle } from './control.ts'
import { create, externalLink } from './dom.ts'
import type { Source } from './estimates.ts'
import type { Period } from './history.ts'
import { createLineageView, formatShare } from './lineageview.ts'
import { REACHES } from './around.ts'
import { createPreview } from './preview.ts'
import type { Lineage } from './lineage.ts'
import { type Beliefs, describeReligion } from './religions.ts'
import { type Count, formatPeople } from './population.ts'
import type { Part } from './territories.ts'
import { formatRange, formatYear, type View } from './timeline.ts'
import { wikipediaUrl } from './wikipedia.ts'

const withoutParentheses = (name: string) => name.replace(/^\(|\)$/g, '')

/** Names the source of a number of people. */
const creditOf = ({ name, url, license }: Source) => [externalLink(name, url), ` (${license}). `]

/** Facts about a place that the borders alone don't show, with where they come from. */
function noteBox(title: string, facts: [term: string, text: string][], note: string | undefined, sources: Link[]) {
  const box = create('div', 'note')
  box.append(create('strong', '', title))
  if (facts.length) {
    const list = create('dl', '')
    for (const [term, text] of facts) list.append(create('dt', '', term), create('dd', '', text))
    box.append(list)
  }
  if (note) box.append(create('p', '', note))
  box.append(linksTo('Sources', sources))
  return box
}

function linksTo(label: string, sources: Link[]) {
  const links = create('p', '', `${label}: `)
  sources.forEach(({ title, url }, i) => links.append(i ? ', ' : '', externalLink(title, url)))
  return links
}

/** What one claimant bases its claim on, with links to what supports it. */
function claimText({ by, basis, sources }: Basis) {
  const text = create('div', 'claim')
  text.append(create('h4', '', `Claim by ${withArticle(by)}`), create('p', '', basis), linksTo('What supports it', sources))
  return text
}
const basisOf = ({ claimedBy, basis, sources }: ClaimShape): Basis => ({ by: claimedBy, basis, sources })

/** A land that states claimed without holding it, and who was there. */
function claimBox(name: string, claims: ClaimShape[]) {
  const [{ onTheGround, groundSources }] = claims
  const box = create('div', 'note')
  box.append(create('strong', '', `${name}: claimed by ${listNames(claims.map(({ claimedBy }) => claimedBy))}`))
  const list = create('dl', '')
  list.append(create('dt', '', 'Held by'), create('dd', '', onTheGround))
  box.append(list, linksTo('Sources', groundSources), ...claims.map((claim) => claimText(basisOf(claim))))
  return box
}

/** What else is known about the selected place or state in the chosen year. */
export interface Status {
  dispute?: Dispute
  /** Claims to the selected place by states that did not hold it. */
  claims: ClaimShape[]
  /** Land that the selected state claimed but did not hold. */
  claimed: ClaimShape[]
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

function describe({ dispute, claims, claimed, occupation, occupations, satellites, satellite }: Status): HTMLElement[] {
  const boxes: HTMLElement[] = []
  if (dispute) {
    const { name, heldBy, claimedBy, note, sources } = dispute
    const box = noteBox(`${name} is disputed`, [['Held by', heldBy], ['Claimed by', claimedBy]], note, sources)
    box.append(...dispute.claims.map(claimText))
    boxes.push(box)
  }
  for (const land of new Set(claims.map(({ name }) => name))) boxes.push(claimBox(land, claims.filter(({ name }) => name === land)))
  if (occupation) {
    const { name, owner, note, sources } = occupation
    boxes.push(noteBox(`${name}: ${statusOf(occupation)}`, [['Land of', owner]], note, sources))
  }
  if (satellite) {
    const { patronName, from, to, note, sources } = satellite
    boxes.push(noteBox(`Depended on ${withArticle(patronName)}, ${formatRange(from, to)}`, [], note, sources))
  }
  if (claimed.length) {
    const box = create('div', 'note')
    box.append(create('strong', '', 'Claimed, but not held'), create('p', '', 'Dotted on the map. Open one to see what the claim rests on.'))
    for (const land of new Set(claimed.map(({ name }) => name))) {
      const details = create('details', '')
      details.append(create('summary', '', land))
      for (const { name, basis, sources } of claimed)
        if (name === land) details.append(create('p', '', basis), linksTo('What supports it', sources))
      box.append(details)
    }
    boxes.push(box)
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
  /** Selects another state, such as a part of this empire or the empire it was part of. */
  onState: (name: string) => void
  /** Present when the state is followed on the map. */
  lineage?: Lineage
  /** The state's Wikidata ids, when the view is about succession. */
  wikidata?: string[]
}

/** What is known about the people of a state in one year. */
export interface People {
  /** Where the count comes from. */
  source: Source
  count?: Count
  beliefs?: Beliefs
}

/** How many people lived there and what they believed in, with where that comes from. Nothing where neither is known. */
function describePeople({ source: estimates, count, beliefs }: People, year: number): HTMLElement[] {
  if (!count && !beliefs) return []
  const facts = create('dl', 'people')
  const source = create('p', 'tip')
  if (count) {
    const share = count.share >= 0.01 ? `, ${formatShare(count.share)} of the world` : ''
    facts.append(create('dt', '', 'Population'), create('dd', '', `${formatPeople(count.people)}${share}`))
    source.append(`Rough estimate${count.year === year ? '' : ` for ${formatYear(count.year)}`} from `, ...creditOf(estimates))
  }
  if (beliefs) {
    const { items, page, wikidata } = beliefs
    facts.append(create('dt', '', items.length > 1 ? 'Religions' : 'Religion'), create('dd', '', items.map(describeReligion).join(', ')))
    const origin = page ? externalLink(`Wikipedia: ${page}`, wikipediaUrl(page)) : externalLink('Wikidata', `https://www.wikidata.org/wiki/${wikidata}`)
    const about = beliefs.year && beliefs.year !== year ? ` for ${beliefs.year}` : ''
    source.append(`Religions${about} from `, origin, '. Some may be missing.')
  }
  return [facts, source]
}

/** Where people around the selected place are counted. */
export interface Around {
  /** In km. */
  reach: number
  source: Source
  /** How many there are, once that is known. */
  people?: number
  failed?: boolean
}

/** Counts the people around a place, at a distance that can be changed. */
function createCounter(onReach: (reach: number) => void) {
  const root = create('div', 'around')
  const result = create('p', '')
  result.setAttribute('role', 'status')
  const choices = create('div', 'reaches')
  choices.setAttribute('role', 'group')
  choices.setAttribute('aria-label', 'How far around the place to count')
  const buttons = REACHES.map((reach) => {
    const button = create('button', '', `${reach.toLocaleString('en')} km`)
    button.type = 'button'
    button.addEventListener('click', () => onReach(reach))
    return button
  })
  choices.append(...buttons)
  const source = create('p', 'tip')
  root.append(create('strong', '', 'People around this place'), result, choices, source)
  root.hidden = true
  return {
    root,
    show(around?: Around) {
      root.hidden = !around
      if (!around) return
      const { reach, people, failed } = around
      source.replaceChildren('Rough estimate from ', ...creditOf(around.source))
      REACHES.forEach((other, i) => buttons[i].setAttribute('aria-pressed', String(other === reach)))
      result.replaceChildren(
        failed ? 'The count could not load. Check your connection.' : people === undefined ? 'Counting…' : create('b', '', formatPeople(people)),
        failed || people === undefined ? '' : ` within ${reach.toLocaleString('en')} km, the circle on the map`,
      )
    },
  }
}

/** What the panel shows for one year, besides who held the place. */
export interface YearView extends Status {
  /** The people of the selected state, or of the state that held the selected place. */
  people: People
  /** The parts of the selected empire. */
  parts: Part[]
  /** The part of it that was clicked. */
  clicked?: string
}

/** The Wikipedia page for a state in a year, or for its other years if it has none then. */
function wikiOf({ territories }: Period, name: string, year?: number) {
  const own = territories.filter((territory) => territory.name === name)
  const now = own.find(({ from, to }) => year && from <= year && year <= to) ?? own[0]
  return now?.wiki ?? EMPIRES.find((empire) => empire.name === name)?.wiki
}

const SHORT = 6
const TABS: [label: string, view?: View][] = [['About'], ['On the map', 'map'], ['Who held this land', 'tree'], ['Who came from whom', 'succession']]

/**
 * The story of one place: who holds it in the chosen year, and everyone who held it before and after.
 * Or of one state: what it is, and the years it is on the map.
 */
export function createPanel(root: HTMLElement, onYear: (year: number) => void, onEmpire: (name: string) => void, onClose: () => void, onReach: (reach: number) => void) {
  const content = create('div', 'content')
  const summary = create('div', 'summary')
  summary.setAttribute('aria-live', 'polite')
  const list = create('ol', 'periods')
  const parts = create('div', 'parts')
  const close = create('button', 'close', '×')
  close.type = 'button'
  close.setAttribute('aria-label', 'Close')
  close.addEventListener('click', onClose)
  const preview = createPreview(() => scrollToCurrent())
  const counter = createCounter(onReach)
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
    create('p', '', 'The states that held its land before it are on the left, and those that held it after are on the right. A thicker line means more land.'),
    create('p', '', 'Click a state to see who held its land in turn. In each box, “this land” is the land of the state it branches from, and the year is when most of it changed hands.'),
    create('p', '', 'Click Map to follow a state on the map.'),
    create('p', 'tip', 'A state is left out only if less than 1% of its own land, and of the other state’s land, passed between them. Occupied land since 1900 is left out too.'),
  )
  const successionNote = create('div', 'tree-note')
  const wikidata = create('p', 'tip')
  successionNote.append(
    create('p', '', 'The states it came from are on the left, and those that came from it are on the right, as recorded in Wikidata, the database behind Wikipedia.'),
    create('p', '', 'This is about succession, not land. Click a state to go further back or forward. A state without a Map button is not on this map.'),
    wikidata,
  )
  content.append(summary, counter.root, tabs, lineageView.root, treeNote, successionNote, parts, preview.root, placeButton, tip, heading, list)
  root.replaceChildren(close, content)

  let state: StateView | undefined
  let periods: Period[] = []
  let current: Period | undefined
  let allParts = false

  function scrollToCurrent() {
    const button = list.querySelector<HTMLElement>('[aria-current]')
    // Scrolling only the list, because scrollIntoView can move the whole page on a phone.
    if (button) list.scrollTop = button.offsetTop - list.clientHeight / 2
  }

  function showParts(year: number, all: Part[], clicked?: string) {
    parts.hidden = all.length < 2 || Boolean(state?.view)
    if (parts.hidden) return
    const items = create('ul', 'relatives')
    items.append(
      ...(allParts ? all : all.slice(0, SHORT)).map(({ name, unnamed, share }) => {
        const row = create(unnamed ? 'p' : 'button', '')
        const scattered = EMPIRES.some((empire) => empire.name === name && empire.scattered)
        row.append(create('span', '', unnamed && scattered ? 'Other lands' : name), create('span', 'range', formatShare(share)))
        if (!unnamed) {
          row.title = `Show only ${name}`
          row.addEventListener('click', () => state?.onState(name))
        }
        const item = create('li', name === clicked ? 'clicked' : '')
        item.append(row)
        return item
      }),
    )
    parts.replaceChildren(create('h3', '', `Parts in ${formatYear(year)}`), items)
    if (allParts || all.length <= SHORT) return
    const more = create('button', 'more', `Show ${all.length - SHORT} more`)
    more.type = 'button'
    more.addEventListener('click', () => {
      allParts = true
      showParts(year, all, clicked)
    })
    parts.append(more)
  }

  function summarizeAbsent(name: string, year: number) {
    preview.show(wikiOf(periods[0], name))
    summary.replaceChildren(create('h2', '', name), create('p', 'dates', `Not on the map in ${formatYear(year)}`))
  }

  function summarize(period: Period, year: number, status: Status, people: People) {
    const { dispute } = status
    const extra = describe(status)
    const territory = period.territories.find(({ from, to }) => from <= year && year <= to)
    preview.show(period.name && wikiOf(period, period.name, year))
    if (!territory) {
      const title = dispute?.name ?? status.claims[0]?.name
      const range = formatRange(period.from, period.to)
      summary.replaceChildren(
        create('h2', '', title ?? 'No state on record'),
        create('p', 'dates', title ? `No state on record, ${range}` : range),
        counter.root,
        ...(title
          ? extra
          : [create('p', '', "The data has no state here for these years. That doesn't mean the land was empty. Many peoples lived and governed themselves outside the states that this map shows.")]),
      )
      return
    }
    const name = period.name!
    const { empire } = territory
    summary.replaceChildren(create('h2', '', name), create('p', 'dates', formatRange(period.from, period.to)))
    summary.after(counter.root)
    if (empire && empire !== name) {
      const line = create('p', '', 'Part of: ')
      const whole = create('button', 'link', empire)
      whole.type = 'button'
      whole.addEventListener('click', () => (state ? state.onState(empire) : onEmpire(empire)))
      line.append(whole)
      summary.append(line)
    }
    if (!state?.view) summary.append(...describePeople(people, year))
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
      successionNote.hidden = state?.view !== 'succession'
      wikidata.replaceChildren('Volunteers write these links, so some are missing or debatable. See or correct them on Wikidata: ')
      state?.wikidata?.forEach((id, i) =>
        wikidata.append(i ? ', ' : '', externalLink(id, `https://www.wikidata.org/wiki/${id}`)),
      )
      content.classList.toggle('viewing', !about)
      heading.hidden = list.hidden = !about
      placeButton.hidden = tip.hidden = !about || !state?.onPlace
      if (state?.lineage) lineageView.open(state.lineage)
      content.scrollTop = 0
      current = undefined
      allParts = false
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

    update(year: number, { parts, clicked, people, ...status }: YearView) {
      const index = periods.findIndex(({ from, to }) => from <= year && year <= to)
      const period: Period | undefined = periods[index]
      showParts(year, parts, clicked)
      if (state?.view === 'map') lineageView.update(year)
      if (period) summarize(period, year, status, people)
      else if (state) summarizeAbsent(state.name, year)
      if (period === current) return
      current = period
      list.querySelector('[aria-current]')?.removeAttribute('aria-current')
      if (!period) return
      list.children[index].firstElementChild!.setAttribute('aria-current', 'true')
      scrollToCurrent()
    },

    /** Shows how many people lived around the selected place, or hides it. */
    around: counter.show,

    close() {
      periods = []
      preview.show()
      root.hidden = true
    },
  }
}
