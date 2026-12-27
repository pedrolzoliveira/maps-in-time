import '@fontsource/alegreya-sans/500.css'
import '@fontsource/alegreya-sans/700.css'
import '@fontsource/alegreya/500.css'
import './style.css'
import { type Disputes, disputeAt } from './disputes.ts'
import { createMap } from './map.ts'
import { createPanel } from './panel.ts'
import { createSearch, type Entry } from './search.ts'
import { createSearchBox } from './searchbox.ts'
import { atlas, type TerritoryTopology } from './territories.ts'
import { changeIndex, changeYears, formatAddress, formatYear, LAST_YEAR, parseAddress, parseYear, START_YEAR } from './timeline.ts'

const STEP_MS = 450
const TICKS = [-3400, 1, 1000, 1500, 1800, 1900, LAST_YEAR]

const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const status = element('status')
const form = element<HTMLFormElement>('timeline')
const slider = element<HTMLInputElement>('slider')
const yearInput = element<HTMLInputElement>('year')
const playButton = element<HTMLButtonElement>('play')
const previous = element<HTMLButtonElement>('previous')
const next = element<HTMLButtonElement>('next')

async function load<T>(file: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${file}`)
  if (!response.ok) throw new Error(`${file} failed to load: ${response.status}`)
  return response.json()
}

async function start() {
  const borders = load<TerritoryTopology>('territories.topo.json')
  const disputes = await load<Disputes>('disputes.geo.json')
  const [topology, map] = await Promise.all([borders, createMap('map', disputes, (place) => select(place))])
  const { at, historyAt, locate } = atlas(topology)
  const territories = topology.objects.territories.geometries.map(({ properties }) => properties)
  // The slider moves one border change at a time, so eras with more changes get more room.
  const years = changeYears(
    [...territories, ...disputes.features.map(({ properties }) => properties)],
  )
  const last = years.length - 1

  let timer: number | undefined
  const stop = () => {
    clearInterval(timer)
    timer = undefined
    playButton.textContent = 'Play'
  }

  let drawn: number | undefined
  let shownYear = START_YEAR
  function show(year: number) {
    const index = changeIndex(years, year)
    if (index !== drawn) map.draw(at(years[index]), years[index])
    drawn = index
    shownYear = year
    slider.value = String(index)
    slider.setAttribute('aria-valuetext', formatYear(year))
    yearInput.value = formatYear(year)
    previous.disabled = index === 0
    next.disabled = index === last
    element('key').hidden = !disputes.features.some(({ properties: { from, to } }) => from <= year && year <= to)
    updatePanel()
    saveAddress()
  }

  let selected: [number, number] | undefined
  const saveAddress = () => history.replaceState(null, '', `#${formatAddress(shownYear, selected)}`)
  const panel = createPanel(element('panel'), (year) => (stop(), show(year)), () => select())

  const updatePanel = () => {
    if (selected) panel.update(shownYear, disputeAt(disputes, selected, shownYear))
  }

  function select(place?: [number, number], name?: string) {
    const periods = place ? historyAt(place, name) : []
    selected = periods.length ? place : undefined
    map.mark(selected)
    if (selected) panel.open(periods)
    else panel.close()
    updatePanel()
    saveAddress()
  }

  /** Stays in the chosen year if the state existed then, and otherwise goes to its first year. */
  function goToEntry({ name, territories: indices }: Entry) {
    stop()
    const index =
      indices.find((i) => territories[i].from <= shownYear && shownYear <= territories[i].to) ?? indices[0]
    const { from, to } = territories[index]
    const { place, box } = locate(index)
    if (shownYear < from || shownYear > to) show(from)
    select(place, name)
    map.goTo(box)
  }
  createSearchBox(element('search'), createSearch(territories), goToEntry)

  window.addEventListener('keydown', ({ key }) => key === 'Escape' && select())
  const step = (by: number) => show(years[Math.min(last, Math.max(0, drawn! + by))])

  slider.max = String(last)
  slider.addEventListener('input', () => {
    stop()
    show(years[Number(slider.value)])
  })
  previous.addEventListener('click', () => (stop(), step(-1)))
  next.addEventListener('click', () => (stop(), step(1)))
  playButton.addEventListener('click', () => {
    if (timer !== undefined) return stop()
    if (drawn === last) show(years[0])
    playButton.textContent = 'Pause'
    timer = window.setInterval(() => {
      step(1)
      if (drawn === last) stop()
    }, STEP_MS)
  })

  const applyTyped = () => show(parseYear(yearInput.value) ?? shownYear)
  yearInput.addEventListener('focus', () => (stop(), yearInput.select()))
  yearInput.addEventListener('change', applyTyped)
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    yearInput.blur()
  })

  function showAddress() {
    const { year = START_YEAR, place } = parseAddress(decodeURIComponent(location.hash.slice(1)))
    stop()
    show(year)
    select(place)
  }
  window.addEventListener('hashchange', showAddress)

  for (const year of TICKS) {
    const tick = document.createElement('span')
    tick.textContent = formatYear(year)
    tick.style.setProperty('--at', String(changeIndex(years, year) / last))
    element('ticks').append(tick)
  }

  // Shown first, because it takes room from the panel, which scrolls its list to the chosen year.
  form.hidden = false
  element('search').hidden = false
  showAddress()
  status.hidden = true
}

start().catch((error) => {
  console.error(error)
  status.textContent = 'The map could not load. Check your connection and reload the page.'
})
