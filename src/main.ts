import '@fontsource/alegreya-sans/500.css'
import '@fontsource/alegreya-sans/700.css'
import '@fontsource/alegreya/500.css'
import './style.css'
import { SATELLITES } from '../data/control.ts'
import type { SuccessionData } from '../scripts/data/wikidata.ts'
import { decodeOccupied, groupOccupied, occupationAt, occupationsBy, type OccupiedTopology, satelliteIn, satellitesOf } from './control.ts'
import { claimsAt, claimsBy, type ClaimTopology, decodeClaims } from './claims.ts'
import { type Disputes, disputeAt } from './disputes.ts'
import { belongsTo, wholeOf } from './empires.ts'
import { areaOf } from './geometry.ts'
import { NO_STATE } from './history.ts'
import { createLandList } from './landlist.ts'
import { boxOf, claimedLands, disputedLands, occupiedLands, placeIn } from './lands.ts'
import { createLineages, type Lineage } from './lineage.ts'
import { createMap } from './map.ts'
import { createPanel } from './panel.ts'
import { closestEntry, createSearch, type Entry, toEntries } from './search.ts'
import { createSearchBox } from './searchbox.ts'
import { atlas, groupEmpires, type TerritoryTopology } from './territories.ts'
import { createSuccession, type Successor } from './succession.ts'
import { createTree, landTree, type TreeKind } from './tree.ts'
import { changeIndex, changeYears, formatAddress, formatYear, LAST_YEAR, parseAddress, parseYear, START_YEAR, type View } from './timeline.ts'

type Place = [number, number]

const STEP_MS = 450
const PHONE = window.matchMedia('(max-width: 700px)')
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
  const [disputes, claims, outlines, successions] = await Promise.all([
    load<Disputes>('disputes.geo.json'),
    load<ClaimTopology>('claims.topo.json').then(decodeClaims),
    load<OccupiedTopology>('occupied.topo.json').then(decodeOccupied),
    load<SuccessionData>('succession.json'),
  ])
  const [data, map] = await Promise.all([
    borders,
    createMap('map', disputes, claims, (place) => ready && selectAt(place), (place) => ready && selectPlace(place)),
  ])
  const occupied = groupOccupied(outlines, data.objects.territories.geometries.map(({ properties }) => properties))
  map.occupy(occupied)
  const topology = groupEmpires(data)
  const { at, historyAt, historyOf, locate, geometryOf, merged, boxAround, landsOf, partsOf } = atlas(topology)
  const territories = topology.objects.territories.geometries.map(({ properties }) => properties)
  const lineageOf = createLineages(territories, geometryOf, boxAround, (index) => locate(index).place, occupied.features)
  const entries = toEntries(territories)
  /** The area of its largest piece in the data, which is enough to put states in order. */
  const sizes = new Map<Entry, number>()
  const sizeOf = (entry: Entry) => {
    if (!sizes.has(entry)) sizes.set(entry, Math.max(...entry.territories.map((index) => areaOf(geometryOf(index)))))
    return sizes.get(entry)!
  }
  const succession = createSuccession(territories, entries, successions, sizeOf)
  const heldLand = landTree(({ name, from }) => lineageOf(name, from)!)
  const cameFrom: TreeKind<Successor> = {
    branches: succession.branches,
    none: { before: 'No predecessor in Wikidata', after: 'No successor in Wikidata' },
    current: 'It still exists',
    hint: { before: 'Show what it came from', after: 'Show what came from it' },
    more: (count) => `Show ${count} more`,
    less: 'Show fewer',
  }
  // The slider moves one border change at a time, so eras with more changes get more room.
  const years = changeYears(
    [...territories, ...SATELLITES, ...[...disputes.features, ...claims.features, ...occupied.features].map(({ properties }) => properties)],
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
    const hasDisputed = disputes.features.some(isNow)
    const hasClaimed = claims.features.some(isNow)
    const hasOccupied = occupied.features.some(isNow)
    element('disputed-key').hidden = !hasDisputed
    element('claimed-key').hidden = !hasClaimed
    element('occupied-key').hidden = !hasOccupied
    element('no-key').hidden = hasDisputed || hasClaimed || hasOccupied
    landList.update(year)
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
  const panel = createPanel(element('panel'), (year) => (stop(), show(year)), (name) => selectState(name, selected.place), () => clear())

  /** The territory at a place in the chosen year. If two states share it, the one with the given name. */
  const holderOf = (place: Place, name?: string) =>
    historyAt(place, name)
      .find(({ from, to }) => from <= shownYear && shownYear <= to)
      ?.territories.find(({ from, to }) => from <= shownYear && shownYear <= to)

  function updatePanel() {
    const { state, place } = selected
    if (!state && !place) return
    if (followed) map.spotlight(followed.holders(shownYear).map(({ name }) => name))
    const dispute = place && disputeAt(disputes, place, shownYear)
    const occupation = place && occupationAt(occupied, place, shownYear)
    const claimed = state ? claimsBy(claims, state, shownYear) : []
    const satellites = state ? satellitesOf(state, shownYear) : []
    if (state && !selected.view) {
      const names = satellites.map((satellite) => satellite.state)
      map.highlight([state], highlightedPlace, names, claimed.map(({ claimedBy }) => claimedBy))
    }
    const holder = place && holderOf(place, state)
    // A state's panel only mentions what happened at the clicked place while that state holds it.
    const holds = !state || (holder && belongsTo(state, holder))
    panel.update(shownYear, {
      dispute: holds ? dispute : undefined,
      occupation: holds ? occupation : undefined,
      claims: holds && place ? claimsAt(claims, place, shownYear) : [],
      claimed,
      occupations: state ? occupationsBy(occupied, state, shownYear) : [],
      satellites,
      satellite: state ? satelliteIn(state, shownYear) : undefined,
      parts: state ? partsOf(state, shownYear) : [],
      clicked: holder?.name,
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

  /** On a phone the list and the panel share the same spot. */
  function makeRoom() {
    if (PHONE.matches) landList.close()
  }

  function selectPlace(place: Place, name?: string) {
    const known = historyAt(place, name)
    if (!known.length && !map.isLand(place)) return clear()
    const periods = known.length ? known : NO_STATE
    selected = { place }
    makeRoom()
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
    makeRoom()
    unfollow()
    const lineage = view && view !== 'succession' ? lineageOf(state, shownYear) : undefined
    const successor = view === 'succession' ? succession.stateOf(closestEntry(entries, state, shownYear)!) : undefined
    const labels = at(shownYear).labels.features
    const label =
      labels.find(({ properties: { name } }) => name === state) ??
      labels.find(({ properties: { whole } }) => whole === state)
    map.mark()
    highlightedPlace = place ?? (label?.geometry.coordinates as Place | undefined)
    map.highlight([state], highlightedPlace)
    panel.open(periods, {
      name: state,
      onPlace: place && (() => selectPlace(place, state)),
      view,
      onView: (next) => selectState(state, place, next),
      onState: (name) => {
        const holder = place && holderOf(place, name)
        if (holder && belongsTo(name, holder)) return selectState(name, place)
        selectState(name)
        map.goTo(boxAround(landsOf(name, shownYear)))
      },
      lineage,
      wikidata: successor?.ids,
    })
    if (view === 'map' && lineage) {
      followed = lineage
      map.outline(merged(lineage.land))
      map.goTo(boxAround(lineage.land))
    }
    if (view === 'tree' && lineage) tree.open({ ...lineage.entry, entry: lineage.entry }, heldLand)
    if (successor) tree.open(successor, cameFrom)
    updatePanel()
    saveAddress()
  }

  function selectAt(place: Place) {
    const holder = holderOf(place)
    if (holder) selectState(wholeOf(holder), place)
    // Land without a state in the data still has a story. Outlines of disputes and claims can reach past the coast.
    else if (map.isLand(place) || disputeAt(disputes, place, shownYear)) selectPlace(place)
    else clear()
  }
  window.addEventListener('keydown', ({ key }) => {
    if (key !== 'Escape') return
    // The first Escape closes the panel, and the next one closes the list.
    if (selected.state || selected.place) clear()
    else landList.close()
  })

  const firstYear = ({ features }: { features: { properties: { from: number } }[] }) =>
    Math.min(...features.map(({ properties }) => properties.from))
  const landList = createLandList(
    element('lands'),
    element<HTMLButtonElement>('keys'),
    (year) => [
      { title: 'Occupied land', lands: occupiedLands(occupied, year) },
      { title: 'Claimed, but not held', lands: claimedLands(claims, year) },
      { title: 'Disputed territory', lands: disputedLands(disputes, year) },
    ],
    `This list is not complete. So far it covers occupations since ${firstYear(occupied)}, claims in the Americas since ${firstYear(claims)}, and ${disputes.features.length} disputes since ${firstYear(disputes)}.`,
    (land) => {
      stop()
      selectPlace(placeIn(land))
      map.goTo(boxOf(land))
    },
  )

  /** Stays in the chosen year if the state existed then, and otherwise goes to its first year. */
  function goToEntry({ name, territories: indices }: Entry) {
    stop()
    const index =
      indices.find((i) => territories[i].from <= shownYear && shownYear <= territories[i].to) ?? indices[0]
    const { from, to } = territories[index]
    const { place, box } = locate(index)
    if (shownYear < from || shownYear > to) show(from)
    selectState(name, place, selected.view)
    const lands = landsOf(name, shownYear)
    if (!selected.view) map.goTo(territories[index].empire === name ? boxAround(lands) : box)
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
  element('keys').hidden = false
  ready = true
  showAddress()
  status.hidden = true
}

start().catch((error) => {
  console.error(error)
  status.textContent = 'The map could not load. Check your connection and reload the page.'
})
