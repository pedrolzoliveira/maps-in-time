import '@fontsource/alegreya-sans/500.css'
import '@fontsource/alegreya-sans/700.css'
import '@fontsource/alegreya/500.css'
import '@fontsource/alegreya/700.css'
import './style.css'
import { SATELLITES } from '../data/control.ts'
import type { Group } from '../data/religions.ts'
import type { War, WarEvent, WarEvents } from '../scripts/data/warlist.ts'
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
import { createColoring, isColoring } from './coloring.ts'
import { countAround, REACHES, unpack } from './around.ts'
import { createGifDialog } from './gifdialog.ts'
import { ESTIMATES, type Estimates, parseSource, type SourceId } from './estimates.ts'
import { closestYear, formatScale, parseScale, type Scale, USUAL_SCALE } from './heat.ts'
import { colorHeat, type HeatPicture, loadHeat } from './heatpicture.ts'
import { type Coloring, createMap } from './map.ts'
import { createPanel } from './panel.ts'
import { between, countPeople, countWorld, formatPeople, type Population } from './population.ts'
import { colorOf as religionColor, describeReligion, groupsOf, type Religions, religionsIn, toSquares } from './religions.ts'
import { closestEntry, createSearch, type Entry, toEntries } from './search.ts'
import { createSearchBox, type Suggestion } from './searchbox.ts'
import { atlas, groupEmpires, type TerritoryTopology } from './territories.ts'
import { createSuccession, type Successor } from './succession.ts'
import { createTree, landTree, type TreeKind } from './tree.ts'
import { create } from './dom.ts'
import { createWarPanel, type ShownWar } from './warpanel.ts'
import { boxAroundEvents, createSides, createWarSearch, endYear, eventsIn, eventsOf, isAt, yearsOf } from './wars.ts'
import { changeIndex, changeYears, formatAddress, formatRange, formatYear, LAST_DAY, LAST_YEAR, parseAddress, parseYear, START_YEAR, type View } from './timeline.ts'

type Place = [number, number]

const STEP_MS = 450
/** A war plays slowly enough to read along, unless that would take too long. */
const [WAR_STEP_MS, WAR_MS] = [3500, 60_000]
/** The search box lists no more than this. */
const MOST_FOUND = 60
/** The pictures of the population that stay ready. */
const MOST_PICTURES = 4
const PHONE = window.matchMedia('(max-width: 700px)')
const TICKS = [-3400, 1, 1000, 1500, 1800, 1900, LAST_YEAR]

const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const status = element('status')
const form = element<HTMLFormElement>('timeline')
const slider = element<HTMLInputElement>('slider')
const yearInput = element<HTMLInputElement>('year')
const asOf = element('as-of')
asOf.textContent = `as of ${LAST_DAY}`
const playButton = element<HTMLButtonElement>('play')
const previous = element<HTMLButtonElement>('previous')
const next = element<HTMLButtonElement>('next')

async function load<T>(file: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${file}`)
  if (!response.ok) throw new Error(`${file} failed to load: ${response.status}`)
  return response.json()
}

const estimates = new Map<SourceId, Promise<Estimates>>()
/** Loads the numbers of a source of population estimates, once. */
function loadEstimates(id: SourceId) {
  const known = estimates.get(id)
  if (known) return known
  const source = ESTIMATES[id]
  const loading = Promise.all([load<Population>(`${source.folder}population.json`), load<number[]>(`${source.folder}heat.json`)]).then(
    ([population, heatYears]) => ({ ...source, id, population, heatYears }),
  )
  estimates.set(id, loading)
  // Choosing it again tries again.
  loading.catch(() => estimates.delete(id))
  return loading
}

async function start() {
  // The map takes clicks as soon as it is there, which can be before the borders have loaded.
  let ready = false
  const borders = load<TerritoryTopology>('territories.topo.json')
  const [disputes, claims, outlines, successions, wars, firstSource, religions] = await Promise.all([
    load<Disputes>('disputes.geo.json'),
    load<ClaimTopology>('claims.topo.json').then(decodeClaims),
    load<OccupiedTopology>('occupied.topo.json').then(decodeOccupied),
    load<SuccessionData>('succession.json'),
    load<War[]>('wars.json'),
    loadEstimates(parseSource(new URLSearchParams(location.search).get('estimates'))),
    load<Religions>('religions.json'),
  ])
  const [data, map] = await Promise.all([
    borders,
    createMap('map', disputes, claims, (place) => ready && selectAt(place), (place) => ready && selectPlace(place), (event) => openEvent(event)),
  ])
  const occupied = groupOccupied(outlines, data.objects.territories.geometries.map(({ properties }) => properties))
  map.occupy(occupied)
  /** The population estimates that are shown. */
  let source = firstSource
  const topology = groupEmpires(data)
  const { at, historyAt, historyOf, locate, geometryOf, merged, boxAround, landsOf, partsOf, boxOf: boxOfShape } = atlas(topology)
  const territories = topology.objects.territories.geometries.map(({ properties }) => properties)
  const lineageOf = createLineages(territories, geometryOf, boxAround, (index) => locate(index).place, occupied.features)
  const entries = toEntries(territories)
  const searchWars = createWarSearch(wars)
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
  /** The years that the slider and the arrows move through: every border change, or every year of the chosen war. */
  let axis = years
  let position = 0
  let war: ShownWar | undefined
  /** Whether the list of wars is open. */
  let browsing = false

  let timer: number | undefined
  const stop = () => {
    clearInterval(timer)
    timer = undefined
    playButton.textContent = 'Play'
  }

  let drawn: number | undefined
  let shownYear = START_YEAR
  function show(year: number) {
    if (war && (year < axis[0] || year > axis.at(-1)!)) leaveWar()
    const index = changeIndex(years, year)
    if (index !== drawn) map.draw(at(years[index]), years[index])
    drawn = index
    shownYear = year
    position = changeIndex(axis, year)
    slider.value = String(position)
    slider.setAttribute('aria-valuetext', formatYear(year))
    yearInput.value = formatYear(year)
    asOf.hidden = year !== LAST_YEAR
    previous.disabled = position === 0
    next.disabled = position === axis.length - 1
    const isNow = ({ properties: { from, to } }: { properties: { from: number; to: number } }) => from <= year && year <= to
    const hasDisputed = disputes.features.some(isNow)
    const hasClaimed = claims.features.some(isNow)
    const hasOccupied = occupied.features.some(isNow)
    element('disputed-key').hidden = !hasDisputed
    element('claimed-key').hidden = !hasClaimed
    element('occupied-key').hidden = !hasOccupied
    element('no-key').hidden = hasDisputed || hasClaimed || hasOccupied
    landList.update(year)
    if (war) map.events(eventsIn(isAt(year)(war.war) ? war.events : [], year))
    warPanel.update(year)
    updateColors()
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
  function saveAddress() {
    const options = [
      ...(coloring === 'borders' ? [] : [`show=${coloring}`]),
      ...(source.id === 'hyde' ? [] : [`estimates=${source.id}`]),
      ...(coloring === 'population' && !isUsual(scale) ? [`scale=${formatScale(scale)}`] : []),
      ...(coloring === 'population' && !hasStates ? ['borders=off'] : []),
    ]
    const place = encodeURI(formatAddress({ year: shownYear, ...selected, war: war?.war.title }))
    history.replaceState(null, '', `${location.pathname}${options.length ? `?${options.join('&')}` : ''}#${place}`)
  }
  const panel = createPanel(element('panel'), (year) => (stop(), show(year)), (name) => selectState(name, selected.place), () => dismiss(), (next) => {
    reach = next
    updateAround()
  })

  let reach = REACHES[2]
  const cells = new Map<string, Promise<Uint8Array>>()
  const cellsOf = (year: number) => `${import.meta.env.BASE_URL}data/${source.folder}people/${year}.bin`
  /** Loads where people lived in one of the years of the heat map. */
  function loadCells(year: number) {
    const url = cellsOf(year)
    const known = cells.get(url)
    if (known) return known
    const loading = fetch(url).then(async (response) => {
      if (!response.ok) throw new Error(`The people of ${year} failed to load: ${response.status}`)
      return unpack(await response.arrayBuffer())
    })
    cells.set(url, loading)
    // Selecting a place again tries again.
    loading.catch(() => cells.delete(url))
    return loading
  }

  let latestCount: symbol | undefined
  /** Counts the people around the selected place, where no state's own number tells it or the map shows where people lived. */
  async function updateAround() {
    const { place, state } = selected
    const count = (latestCount = Symbol())
    if (!place || state || (coloring !== 'population' && holderOf(place))) {
      map.circle()
      return panel.around()
    }
    const [year, distance, from] = [shownYear, reach, source]
    const { heatYears } = from
    map.circle(place, distance)
    // The number stays until the next one is there, so that it doesn't flicker while the map plays.
    if (!cells.has(cellsOf(closestYear(heatYears, year)))) panel.around({ reach: distance, source: from })
    const after = Math.max(0, heatYears.findIndex((known) => known >= year))
    const around = heatYears.at(-1)! <= year ? [heatYears.at(-1)!] : heatYears[after] === year ? [year] : heatYears.slice(after - 1, after + 1)
    try {
      const counts = (await Promise.all(around.map(loadCells))).map((people) => countAround(people, place, distance))
      if (count === latestCount) panel.around({ reach: distance, source: from, people: between(around, counts, 0, year) })
    } catch (error) {
      console.error(error)
      if (count === latestCount) panel.around({ reach: distance, source: from, failed: true })
    }
  }

  /** The territory at a place in the chosen year. If two states share it, the one with the given name. */
  const holderOf = (place: Place, name?: string) =>
    historyAt(place, name)
      .find(({ from, to }) => from <= shownYear && shownYear <= to)
      ?.territories.find(({ from, to }) => from <= shownYear && shownYear <= to)

  /** What is known about the people of a state or empire. An empire's religions are those of the state it is named after. */
  function peopleOf(name: string | undefined) {
    const lands = name ? landsOf(name, shownYear).map((index) => territories[index]) : []
    // In some years the data only has the parts of an empire, so its other years say which article it is.
    const own = [...lands, ...(lands.length ? territories : [])].find((territory) => territory.name === name && (territory.wiki || territory.wikidata))
    return { source, count: countPeople(source.population, lands, shownYear), beliefs: religionsIn(religions, own, shownYear) }
  }

  let coloring: Coloring = 'borders'
  const isUsual = ({ from, to }: Scale) => from === USUAL_SCALE.from && to === USUAL_SCALE.to
  /** The range of people per km² that the colors of the population cover. */
  let scale = parseScale(new URLSearchParams(location.search).get('scale') ?? '') ?? USUAL_SCALE
  /** Whether the population has the borders and names of the states on top. */
  let hasStates = new URLSearchParams(location.search).get('borders') !== 'off'
  map.showStates(hasStates)
  const switcher = createColoring(
    element('coloring'),
    PHONE.matches,
    scale,
    (next) => {
      colorBy(next)
      updateAround()
      saveAddress()
    },
    (next) => {
      scale = next
      drawHeat()
    },
    () => saveAddress(),
    chooseSource,
    hasStates,
    (visible) => {
      hasStates = visible
      map.showStates(visible)
      saveAddress()
    },
  )
  switcher.source(source.id)

  let wanted: SourceId | undefined
  /** Changes where the population estimates come from. The others stay until these are there. */
  async function chooseSource(id: SourceId) {
    wanted = id
    try {
      const next = await loadEstimates(id)
      if (wanted !== id) return
      source = next
    } catch (error) {
      console.error(error)
      if (wanted === id) switcher.failed(id)
      return
    }
    switcher.source(id)
    updateColors()
    updatePanel()
    saveAddress()
  }

  function colorBy(next: Coloring) {
    coloring = next
    switcher.choose(next)
    map.colorBy(next, (index) => {
      if (next === 'borders') return
      if (next === 'population') {
        const count = countPeople(source.population, [territories[index]], shownYear)
        return count && `${formatPeople(count.people)} people`
      }
      return religionsIn(religions, territories[index], shownYear)?.items.map(describeReligion).join(', ') ?? 'no data on religions'
    })
    // The key and the list are about stripes and dots that these colors leave no room for.
    if (next !== 'borders') landList.close()
    element('corner').hidden = next !== 'borders'
    updateColors()
  }

  // The number changes with the pictures, so that a browser doesn't use those that it kept from before.
  const pictureOf = (year: number) => `${import.meta.env.BASE_URL}data/${source.folder}heat/${year}.png?levels=2`
  const heatPictures = new Map<string, Promise<HeatPicture>>()
  /** Loads a picture of where people lived in a year, and keeps the last few. */
  function heatOf(url: string) {
    const loading = heatPictures.get(url) ?? loadHeat(url)
    heatPictures.delete(url)
    heatPictures.set(url, loading)
    if (heatPictures.size > MOST_PICTURES) heatPictures.delete(heatPictures.keys().next().value!)
    loading.catch(() => heatPictures.delete(url))
    return loading
  }

  let shownHeat: { url?: string; picture?: HeatPicture } | undefined
  let drawing: number | undefined
  /** Colors the population on the map, at most once for each time that the screen changes. */
  function drawHeat() {
    drawing ??= requestAnimationFrame(() => {
      drawing = undefined
      if (shownHeat?.picture) map.heat(colorHeat(shownHeat.picture, scale))
    })
  }

  async function showHeat(url: string) {
    if (shownHeat?.url === url) return
    // The last picture stays until this one is there.
    const next = (shownHeat = { url, picture: shownHeat?.picture })
    try {
      next.picture = await heatOf(url)
      if (shownHeat === next) drawHeat()
    } catch (error) {
      console.error(error)
      // Coming back to the year tries again.
      if (shownHeat === next) shownHeat = { picture: next.picture }
    }
  }
  /** Redraws the colors that change with the year, besides those of the borders. */
  function updateColors() {
    if (coloring === 'population') {
      const { population, heatYears } = source
      const year = closestYear(heatYears, shownYear)
      showHeat(pictureOf(year))
      // The next picture is ready by the time that playing gets there.
      const following = heatYears[heatYears.indexOf(year) + 1]
      if (following) heatOf(pictureOf(following)).catch(() => {})
      // The estimates end before today, so the last one keeps its own year.
      const counted = Math.min(shownYear, population.years.at(-1)!)
      switcher.population(counted, countWorld(population, counted), year)
    }
    if (coloring === 'religions') {
      const shown = new Set<Group>()
      let hasSeveral = false
      map.religions((index) => {
        const parts = groupsOf(religionsIn(religions, territories[index], shownYear))
        for (const { group } of parts) shown.add(group)
        hasSeveral ||= parts.length > 1
        return toSquares(parts).map((row) => row.map(religionColor))
      })
      switcher.religions(shown, hasSeveral)
    }
  }

  function updatePanel() {
    const { state, place } = selected
    if (!state && !place) {
      updateAround()
      return spotlightWar()
    }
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
      people: peopleOf(state ?? holder?.name),
      parts: state ? partsOf(state, shownYear) : [],
      clicked: holder?.name,
    })
    updateAround()
  }

  function clear() {
    selected = {}
    unfollow()
    map.mark()
    map.highlight()
    panel.close()
    showWars()
    updatePanel()
    saveAddress()
  }

  const warPanel = createWarPanel(element('panel'), wars, searchWars, {
    onWar: (chosen) => selectWar(chosen),
    onEvent: ({ place }) => {
      stop()
      if (place) map.goTo([place[0] - 18, Math.max(-80, place[1] - 12), place[0] + 18, Math.min(80, place[1] + 12)])
    },
    onState: (name) => (stop(), selectState(name)),
  })
  const warsButton = element<HTMLButtonElement>('wars')
  const back = create('button', 'back')
  back.type = 'button'
  back.addEventListener('click', () => clear())
  element('panel').querySelector('.content')!.prepend(back)

  /** Shows the chosen war or the list of wars in the panel, unless a state or place is selected. */
  function showWars() {
    const isFree = !selected.state && !selected.place
    warPanel.show(!isFree ? undefined : war ? 'story' : browsing ? 'list' : undefined)
    back.hidden = !war
    back.textContent = `‹ ${war?.war.title}`
    warsButton.setAttribute('aria-pressed', String(browsing || Boolean(war)))
    if (isFree && (war || browsing)) makeRoom()
  }

  /** Fades the states that aren't known to have fought in the chosen year. */
  function spotlightWar() {
    const sides = war?.sidesIn(shownYear) ?? []
    if (sides.length) map.highlight(sides)
    else map.highlight()
  }

  /** Changes what the slider moves through, and the years written under it. */
  function setAxis(steps: number[], ticks: number[]) {
    axis = steps
    slider.max = String(axis.length - 1)
    element('ticks').classList.toggle('of-war', axis !== years)
    element('ticks').replaceChildren(
      ...ticks.map((year) => {
        const tick = create('span', '', formatYear(year))
        tick.style.setProperty('--at', String(changeIndex(axis, year) / (axis.length - 1)))
        return tick
      }),
    )
    const step = axis === years ? 'border change' : 'year'
    previous.setAttribute('aria-label', `Previous ${step}`)
    next.setAttribute('aria-label', `Next ${step}`)
  }

  let warEvents: Promise<WarEvents> | undefined
  /** Shows a war and plays it, or only shows it if a year is given. */
  async function selectWar(chosen: War, year?: number) {
    stop()
    warPanel.open(undefined)
    const own = yearsOf(chosen)
    browsing = true
    war = undefined
    warEvents ??= load<WarEvents>('war-events.json')
    const choice = (latestChoice = Symbol())
    const events = await warEvents
      .then((all) => eventsOf(all, chosen))
      .catch((error): WarEvent[] => {
        console.error(error)
        warEvents = undefined
        return []
      })
    if (choice !== latestChoice) return
    war = { war: chosen, events, sidesIn: createSides(chosen, events, territories) }
    const count = Math.min(5, own.length)
    setAxis(own, [...new Set(Array.from({ length: count }, (_, i) => own[Math.round((i * (own.length - 1)) / (count - 1))]))])
    warPanel.open(war, own)
    selected = {}
    unfollow()
    map.mark()
    panel.close()
    showWars()
    // A link can have a year that the war doesn't.
    show(year !== undefined && own.includes(year) ? year : chosen.start[0] < own[0] ? own[0] : chosen.start[0])
    warPanel.render()
    const sides = war.sidesIn(chosen.start[0])
    const box = boxAroundEvents(events) ?? (sides.length ? boxAround(sides.flatMap((name) => landsOf(name, shownYear))) : undefined)
    if (box) map.goTo(box)
    if (year === undefined) play()
  }
  let latestChoice: symbol | undefined

  function leaveWar() {
    latestChoice = undefined
    if (!war) return
    stop()
    war = undefined
    warPanel.open(undefined)
    map.events()
    setAxis(years, TICKS)
    showWars()
  }

  /** Closes what the panel shows. A state that was opened from a war goes back to the war. */
  function dismiss() {
    if (!selected.state && !selected.place) {
      browsing = false
      leaveWar()
      show(shownYear)
    }
    clear()
  }

  function openEvent(event: WarEvent) {
    stop()
    if (selected.state || selected.place) clear()
    warPanel.openEvent(event)
  }

  warsButton.addEventListener('click', () => {
    if (browsing && !war && !selected.state && !selected.place) return dismiss()
    leaveWar()
    browsing = true
    show(shownYear)
    clear()
  })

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
    showWars()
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
    showWars()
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
    if (selected.state || selected.place || war || browsing) dismiss()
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

  const gif = createGifDialog(
    element<HTMLDialogElement>('gif-dialog'),
    {
      ground: map.ground, territories, boxOf: boxOfShape, at, occupied, disputes, heatUrl: pictureOf,
      get source() {
        return source
      },
      beliefsOf: (index, year) => groupsOf(religionsIn(religions, territories[index], year)),
      peopleIn: (year) => countWorld(source.population, year),
    },
    map.view,
  )
  element('gif').addEventListener('click', () => {
    stop()
    // A war is best seen up close, in its own years.
    gif.open({ from: war ? axis[0] : START_YEAR, to: war ? axis.at(-1)! : LAST_YEAR, coloring, scale, here: Boolean(war) })
  })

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
  const searchStates = createSearch(territories)
  createSearchBox(element('search'), (query) => {
    const states = searchStates(query).map(({ entry, hint, rank }) => ({
      rank, hint, name: entry.name, range: formatRange(entry.from, entry.to), onPick: () => goToEntry(entry),
    }))
    const found = searchWars(query).map(({ war, rank, alias }) => ({
      rank, hint: alias ? `War, also called ${alias}` : 'War', name: war.title, range: formatRange(war.start[0], endYear(war)), onPick: () => selectWar(war),
    }))
    // Equally good states come before wars, because the sort is stable.
    return [...states, ...found].sort((a, b) => a.rank - b.rank).slice(0, MOST_FOUND) satisfies Suggestion[]
  })

  const step = (by: number) => show(axis[Math.min(axis.length - 1, Math.max(0, position + by))])

  slider.addEventListener('input', () => {
    stop()
    show(axis[Number(slider.value)])
  })
  previous.addEventListener('click', () => (stop(), step(-1)))
  next.addEventListener('click', () => (stop(), step(1)))
  function play() {
    stop()
    if (position === axis.length - 1) show(axis[0])
    playButton.textContent = 'Pause'
    timer = window.setInterval(() => {
      step(1)
      if (position === axis.length - 1) stop()
    }, war ? Math.max(STEP_MS, Math.min(WAR_STEP_MS, WAR_MS / axis.length)) : STEP_MS)
  }
  playButton.addEventListener('click', () => (timer === undefined ? play() : stop()))

  const applyTyped = () => show(parseYear(yearInput.value) ?? shownYear)
  yearInput.addEventListener('focus', () => (stop(), yearInput.select()))
  yearInput.addEventListener('change', applyTyped)
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    yearInput.blur()
  })

  function showAddress() {
    const { year = START_YEAR, place, state, view, war: title } = parseAddress(decodeURIComponent(location.hash.slice(1)))
    stop()
    const linked = wars.find((war) => war.title === title)
    if (linked) return selectWar(linked, year)
    leaveWar()
    show(year)
    if (state) selectState(state, undefined, view)
    else if (place) selectPlace(place)
    else clear()
  }
  window.addEventListener('hashchange', showAddress)

  setAxis(years, TICKS)

  // Shown first, because it takes room from the panel, which scrolls its list to the chosen year.
  form.hidden = false
  element('search').hidden = false
  element('keys').hidden = false
  element('coloring').hidden = false
  ready = true
  const linked = new URLSearchParams(location.search).get('show')
  if (isColoring(linked)) colorBy(linked)
  showAddress()
  status.hidden = true
}

start().catch((error) => {
  console.error(error)
  status.textContent = 'The map could not load. Check your connection and reload the page.'
})
