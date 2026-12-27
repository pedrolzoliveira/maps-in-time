import { AT_WAR } from '../data/wars.ts'
import type { War, WarEvent } from '../scripts/data/warlist.ts'
import type { Passage } from './chronicle.ts'
import { create, externalLink } from './dom.ts'
import { createPreview } from './preview.ts'
import { formatYear, LAST_YEAR } from './timeline.ts'
import { endYear, eventsIn, formatDates, formatEventDates, type FoundWar, isAt } from './wars.ts'
import { loadChronicle, wikipediaUrl } from './wikipedia.ts'

const SHORT = 6
const MOST_FOUND = 40

function button(text: string, onClick: () => void, className = '') {
  const node = create('button', className, text)
  node.type = 'button'
  node.addEventListener('click', onClick)
  return node
}

export interface ShownWar {
  war: War
  events: WarEvent[]
  /** The states on the map that fought in a year. */
  sidesIn: (year: number) => string[]
}

interface Actions {
  onWar: (war: War) => void
  /** An event was opened, so the map can show where it was. */
  onEvent: (event: WarEvent) => void
  onState: (name: string) => void
}

/** The list of wars, and the story of the one that is chosen, year by year. Shares the panel beside the map. */
export function createWarPanel(root: HTMLElement, wars: War[], search: (query: string) => FoundWar[], actions: Actions) {
  const list = create('div', 'content wars')
  const story = create('div', 'content war')
  root.append(list, story)

  // The list of wars
  const input = create('input', '')
  input.type = 'search'
  input.placeholder = 'Search wars'
  input.setAttribute('aria-label', 'Search wars')
  input.autocomplete = 'off'
  const found = create('div', '')
  list.append(create('h2', '', 'Wars'), input, found)
  let year = 0
  let allNow = false

  function rows(items: { war: War; alias?: string }[]) {
    const box = create('ul', 'relatives')
    for (const { war, alias } of items) {
      const row = button('', () => actions.onWar(war))
      const name = create('span', '', war.title)
      if (alias) name.append(create('span', 'alias', alias))
      const [from, to] = [war.start[0], endYear(war)]
      const range = war.ongoing ? `since ${formatYear(from)}` : from === to ? formatYear(from) : `${formatYear(from)} – ${formatYear(to)}`
      row.append(name, create('span', 'range', range))
      const item = create('li', '')
      item.append(row)
      box.append(item)
    }
    return box
  }

  function renderList() {
    const query = input.value.trim()
    if (query) {
      const results = search(query)
      found.replaceChildren(results.length ? rows(results.slice(0, MOST_FOUND)) : create('p', 'tip', 'No war in the data has that name.'))
      return
    }
    const now = wars.filter(isAt(year))
    found.replaceChildren(
      create('h3', '', `In ${formatYear(year)}${now.length ? ` (${now.length})` : ''}`),
      now.length ? rows((allNow ? now : now.slice(0, SHORT)).map((war) => ({ war }))) : create('p', 'tip', 'No war in the data for this year.'),
      ...(now.length > SHORT ? [button(allNow ? 'Show fewer' : `Show all ${now.length}`, () => ((allNow = !allNow), renderList()), 'more')] : []),
      create('h3', '', 'Best known'),
      rows(wars.slice(0, 12).map((war) => ({ war }))),
      create('p', 'tip', `${wars.length.toLocaleString('en')} wars and conflicts from Wikidata, the database behind Wikipedia. Best known means the most languages with an article.`),
    )
  }
  input.addEventListener('input', renderList)

  // The story of a war
  const title = create('h2', '')
  const dates = create('p', 'dates')
  const about = createPreview(() => {})
  const now = create('div', 'year')
  const heading = create('h3', '')
  const passages = create('div', 'passages')
  const happened = create('div', '')
  const sides = create('div', '')
  now.append(heading, passages, happened, sides)
  story.append(
    title, dates, about.root, now,
    create('p', 'tip', 'Dates, battles and countries come from Wikidata, and can have gaps. The borders change once a year, so they show land that changed hands, not the front lines.'),
  )
  const eventPreview = createPreview(() => {})
  let shown: ShownWar | undefined
  let chronicle: Map<number, Passage[]> | 'loading' | 'failed' = 'loading'
  let loading: AbortController | undefined
  let opened: WarEvent | undefined
  let allEvents = false

  function renderPassages() {
    if (!shown) return
    const { war } = shown
    if (chronicle === 'loading') return passages.replaceChildren(create('p', 'tip', 'Reading Wikipedia…'))
    if (chronicle === 'failed') return passages.replaceChildren(create('p', 'tip', 'Wikipedia could not be reached, so only the dates and battles are shown.'))
    const said = chronicle.get(year)
    if (!said) {
      const inWar = isAt(year)(war)
      return passages.replaceChildren(...(inWar ? [create('p', 'tip', 'The Wikipedia article has nothing dated to this year.')] : []))
    }
    const items = create('ul', '')
    items.append(...said.map(({ text }) => create('li', '', text)))
    const credit = create('p', 'credit', 'Sentences from ')
    const { section } = said.at(-1)!
    credit.append(
      externalLink(`“${war.title}”`, wikipediaUrl(war.title) + (section ? `#${encodeURIComponent(section.replaceAll(' ', '_'))}` : '')),
      ' on Wikipedia, ',
      externalLink('CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'),
    )
    passages.replaceChildren(items, credit)
  }

  function renderEvents() {
    if (!shown) return
    const all = eventsIn(shown.events, year)
    happened.replaceChildren()
    if (!all.length || !isAt(year)(shown.war)) return
    const short = eventsIn(shown.events, year, SHORT)
    if (opened && !short.includes(opened) && all.includes(opened)) short.push(opened)
    const items = create('ul', 'relatives')
    for (const event of allEvents ? all : short) {
      const row = button('', () => {
        opened = opened === event ? undefined : event
        if (opened) actions.onEvent(event)
        renderEvents()
      })
      row.setAttribute('aria-expanded', String(event === opened))
      row.append(create('span', '', event.title), create('span', 'range', formatEventDates(event, year)))
      const item = create('li', '')
      item.append(row)
      if (event === opened) {
        eventPreview.show(event.title)
        const own = wars.find(({ id }) => id === event.war)
        item.append(eventPreview.root)
        if (own) item.append(button('Watch this war', () => actions.onWar(own), 'more'))
      }
      items.append(item)
    }
    happened.append(create('h3', '', `Battles and events (${all.length})`), items)
    if (all.length > short.length || allEvents)
      happened.append(button(allEvents ? 'Show the best known' : `Show all ${all.length}`, () => ((allEvents = !allEvents), renderEvents()), 'more'))
  }

  function renderSides() {
    const names = shown?.sidesIn(year) ?? []
    sides.replaceChildren()
    if (!names.length) return
    const line = create('p', 'sides')
    names.forEach((name, i) => line.append(i ? ', ' : '', button(name, () => actions.onState(name), 'link')))
    sides.append(create('h3', '', 'Known to have taken part'), line)
    const { source } = AT_WAR[shown!.war.id] ?? {}
    if (source) {
      const credit = create('p', 'credit', 'Checked by hand with ')
      credit.append(externalLink('Wikipedia’s list of declarations of war', source))
      sides.append(credit)
    }
  }

  function render() {
    if (!shown) return
    const { war } = shown
    const phase = isAt(year)(war) ? '' : year < war.start[0] ? ', before the war' : ', after the war'
    heading.textContent = `${formatYear(year)}${phase}`
    renderPassages()
    renderEvents()
    renderSides()
  }

  return {
    /** Shows the list of wars, the story of the chosen one, or neither. */
    show(view?: 'list' | 'story') {
      root.dataset.view = view ?? ''
      if (view) root.hidden = false
      if (view === 'list') renderList()
    },
    focus: () => input.focus(),
    open(next: ShownWar | undefined, years: number[] = []) {
      shown = next
      loading?.abort()
      opened = undefined
      allEvents = false
      if (!shown) return
      const { war } = shown
      title.textContent = war.title
      const beyond = !war.ongoing && (war.end ?? war.start)[0] > LAST_YEAR
      dates.textContent = `${formatDates(war)}${war.ongoing || beyond ? `. The borders on this map stop at ${LAST_YEAR}.` : ''}`
      about.show(war.title)
      story.scrollTop = 0
      chronicle = 'loading'
      const { signal } = (loading = new AbortController())
      loadChronicle(war.title, years, signal)
        .then((loaded) => (chronicle = loaded))
        .catch((error) => {
          if (signal.aborted) return
          console.warn('No Wikipedia article:', error)
          chronicle = 'failed'
        })
        .finally(() => signal.aborted || renderPassages())
    },
    openEvent(event: WarEvent) {
      opened = event
      renderEvents()
      happened.querySelector('[aria-expanded="true"]')?.scrollIntoView({ block: 'nearest' })
    },
    update(next: number) {
      if (next === year) return
      year = next
      if (opened && !isAt(year)(opened)) opened = undefined
      if (root.dataset.view === 'list') renderList()
      render()
    },
    render,
  }
}
