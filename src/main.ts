import '@fontsource/alegreya-sans/500.css'
import '@fontsource/alegreya-sans/700.css'
import '@fontsource/alegreya/500.css'
import './style.css'
import { createMap } from './map.ts'
import { snapshots, type TerritoryTopology } from './territories.ts'
import { changeIndex, changeYears, formatYear, LAST_YEAR, parseYear, START_YEAR } from './timeline.ts'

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

async function loadBorders(): Promise<TerritoryTopology> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/territories.topo.json`)
  if (!response.ok) throw new Error(`Borders failed to load: ${response.status}`)
  return response.json()
}

async function start() {
  const [topology, draw] = await Promise.all([loadBorders(), createMap('map')])
  const snapshotAt = snapshots(topology)
  // The slider moves one border change at a time, so eras with more changes get more room.
  const years = changeYears(topology.objects.territories.geometries.map(({ properties }) => properties))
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
    if (index !== drawn) draw(snapshotAt(years[index]))
    drawn = index
    shownYear = year
    slider.value = String(index)
    slider.setAttribute('aria-valuetext', formatYear(year))
    yearInput.value = formatYear(year)
    previous.disabled = index === 0
    next.disabled = index === last
    history.replaceState(null, '', `#${year}`)
  }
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

  const yearInAddress = () => parseYear(location.hash.slice(1)) ?? START_YEAR
  window.addEventListener('hashchange', () => (stop(), show(yearInAddress())))

  for (const year of TICKS) {
    const tick = document.createElement('span')
    tick.textContent = formatYear(year)
    tick.style.setProperty('--at', String(changeIndex(years, year) / last))
    element('ticks').append(tick)
  }

  show(yearInAddress())
  form.hidden = false
  status.hidden = true
}

start().catch((error) => {
  console.error(error)
  status.textContent = 'The map could not load. Check your connection and reload the page.'
})
