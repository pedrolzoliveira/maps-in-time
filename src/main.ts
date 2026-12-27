import '@fontsource/alegreya-sans/500.css'
import '@fontsource/alegreya-sans/700.css'
import '@fontsource/alegreya/500.css'
import './style.css'
import { SATELLITES } from '../data/control.ts'
import { decodeOccupied, occupationAt, occupationsBy, type OccupiedTopology, satelliteIn, satellitesOf } from './control.ts'
import { type Disputes, disputeAt } from './disputes.ts'
import { createLineages, type Lineage } from './lineage.ts'
import { createMap } from './map.ts'
import { createPanel } from './panel.ts'
import { createSearch, type Entry } from './search.ts'
import { createSearchBox } from './searchbox.ts'
import { atlas, type TerritoryTopology } from './territories.ts'
import { createTree } from './tree.ts'
import { changeIndex, changeYears, formatAddress, formatYear, LAST_YEAR, parseAddress, parseYear, START_YEAR, type View } from './timeline.ts'

type Place = [number, number]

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
  // The map takes clicks as soon as it is there, which can be before the borders have loaded.
  let ready = false
  const borders = load<TerritoryTopology>('territories.topo.json')
  const [disputes, occupied] = await Promise.all([
    load<Disputes>('disputes.geo.json'),
    load<OccupiedTopology>('occupied.topo.json').then(decodeOccupied),
  ])
  const [topology, map] = await Promise.all([
    borders,
    createMap('map', disputes, occupied, (place) => ready && selectAt(place), (place) => ready && selectPlace(place)),
  ])
  const { at, historyAt, historyOf, locate, geometryOf, boxOf } = atlas(topology)
  const territories = topology.objects.territories.geometries.map(({ properties }) => properties)
  const lineageOf = createLineages(territories, geometryOf, boxOf, occupied.features)
  // The slider moves one border change at a time, so eras with more changes get more room.
  const years = changeYears(
    [...territories, ...SATELLITES, ...[...disputes.features, ...occupied.features].map(({ properties }) => properties)],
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
    const isNow = ({ properties: { from, to } }: { properties: { from: number; to: number } }) => from <= year && year <= to
    element('disputed-key').hidden = !disputes.features.some(isNow)
    element('occupied-key').hidden = !occupied.features.some(isNow)
    updatePanel()
    saveAddress()
  }

  /** Either a place, or a state and a place in it, unless it came from a link. */
  let selected: { state?: string; place?: Place; view?: View } = {}
  /** Kept in view while a state is highlighted. */
  let highlightedPlace: Place | undefined
  /** The state that is followed on the map. */
  let followed: Lineage | undefined
  const tree = createTree(
    element('tree'),
    ({ name, from }) => lineageOf(name, from)!,
    ({ name }, year) => {
      show(year)
      selectState(name, undefined, 'map')
    },
  )
  function unfollow() {
    followed = undefined
    map.outline()
    tree.close()
  }
  const saveAddress = () =>
    history.replaceState(null, '', `#${encodeURI(formatAddress({ year: shownYear, ...selected }))}`)
  const panel = createPanel(element('panel'), (year) => (stop(), show(year)), () => clear())

  /** Who holds a place in the chosen year. If two states share it, the one with the given name. */
  const holderOf = (place: Place, name?: string) =>
    historyAt(place, name).find(({ from, to }) => from <= shownYear && shownYear <= to)?.name

  function updatePanel() {
    const { state, place } = selected
    if (!state && !place) return
    if (followed) map.spotlight(followed.holders(shownYear).map(({ name }) => name))
    const dispute = place && disputeAt(disputes, place, shownYear)
    const occupation = place && occupationAt(occupied, place, shownYear)
    const satellites = state ? satellitesOf(state, shownYear) : []
    if (state && !selected.view) map.highlight(state, highlightedPlace, satellites.map((satellite) => satellite.state))
    // A state's panel only mentions what happened at the clicked place while that state holds it.
    const isHeld = !state || (place && holderOf(place, state) === state)
    panel.update(shownYear, {
      dispute: isHeld ? dispute : undefined,
      occupation: isHeld ? occupation : undefined,
      occupations: state ? occupationsBy(occupied, state, shownYear) : [],
      satellites,
      satellite: state ? satelliteIn(state, shownYear) : undefined,
    })
  }

  function clear() {
    selected = {}
    unfollow()
    map.mark()
    map.highlight()
    panel.close()
    saveAddress()
  }

  function selectPlace(place: Place, name?: string) {
    const periods = historyAt(place, name)
    if (!periods.length) return clear()
    selected = { place }
    unfollow()
    map.highlight()
    map.mark(place)
    panel.open(periods)
    updatePanel()
    saveAddress()
  }

  function selectState(state: string, place?: Place, view?: View) {
    const periods = historyOf(state)
    if (!periods.length) return clear()
    selected = { state, place, view }
    unfollow()
    const lineage = view && lineageOf(state, shownYear)
    const label = at(shownYear).labels.features.find(({ properties: { name } }) => name === state)
    map.mark()
    highlightedPlace = place ?? (label?.geometry.coordinates as Place | undefined)
    map.highlight(state, highlightedPlace)
    panel.open(periods, {
      name: state,
      onPlace: place && (() => selectPlace(place, state)),
      view,
      onView: (next) => selectState(state, place, next),
      lineage,
    })
    if (view === 'map' && lineage) {
      followed = lineage
      map.outline(geometryOf(lineage.land))
      map.goTo(boxOf(lineage.land))
    }
    if (view === 'tree' && lineage) tree.open(lineage.entry)
    updatePanel()
    saveAddress()
  }

  function selectAt(place: Place) {
    const state = holderOf(place)
    if (state) selectState(state, place)
    // Disputed land can have no state in the data, but it still has a story.
    else if (disputeAt(disputes, place, shownYear)) selectPlace(place)
    else clear()
  }
  window.addEventListener('keydown', ({ key }) => key === 'Escape' && clear())

  /** Stays in the chosen year if the state existed then, and otherwise goes to its first year. */
  function goToEntry({ name, territories: indices }: Entry) {
    stop()
    const index =
      indices.find((i) => territories[i].from <= shownYear && shownYear <= territories[i].to) ?? indices[0]
    const { from, to } = territories[index]
    const { place, box } = locate(index)
    if (shownYear < from || shownYear > to) show(from)
    selectState(name, place, selected.view)
    if (!selected.view) map.goTo(box)
  }
  createSearchBox(element('search'), createSearch(territories), goToEntry)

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
    const { year = START_YEAR, place, state, view } = parseAddress(decodeURIComponent(location.hash.slice(1)))
    stop()
    show(year)
    if (state) selectState(state, undefined, view)
    else if (place) selectPlace(place)
    else clear()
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
  ready = true
  showAddress()
  status.hidden = true
}

start().catch((error) => {
  console.error(error)
  status.textContent = 'The map could not load. Check your connection and reload the page.'
})
