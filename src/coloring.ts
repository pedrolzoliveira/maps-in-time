import type { Group } from '../data/religions.ts'
import { WORLD_SOURCE } from '../data/world.ts'
import { create, externalLink } from './dom.ts'
import { ESTIMATES, type SourceId, SOURCES } from './estimates.ts'
import { colorsOf, densityOf, formatDensity, LEVELS, NARROWEST, type Scale, strengthOf, ticksOf, USUAL_SCALE } from './heat.ts'
import type { Coloring } from './map.ts'
import { formatPeople, otherEstimates, VERY_ROUGH_UNTIL } from './population.ts'
import { GROUPS } from './religions.ts'
import { formatYear } from './timeline.ts'

export const isColoring = (value: string | null | undefined): value is Coloring => value === 'borders' || value === 'population' || value === 'religions'

const colorLabel = (label: string, background: string) => {
  const item = create('li', '')
  const swatch = create('span', 'swatch')
  swatch.style.background = background
  item.append(swatch, label)
  return item
}

/** The colors of the population, with a handle at each end to change how many people they stand for. */
function createScale(start: Scale, onChange: (scale: Scale) => void, onDone: () => void) {
  const root = create('div', 'scale')
  const bar = create('div', 'ramp')
  const ticks = create('div', 'ramp-ticks')
  const note = create('p', '')
  const reset = create('button', 'reset', 'Reset')
  reset.type = 'button'
  reset.setAttribute('aria-label', 'Reset the colors')
  const handle = (label: string) => {
    const input = create('input', '')
    input.type = 'range'
    input.max = String(LEVELS)
    input.setAttribute('aria-label', label)
    return input
  }
  const [least, most] = [handle('Faintest color, in people per km²'), handle('Strongest color, in people per km²')]
  for (const density of ticksOf({ from: 0, to: LEVELS })) {
    // Short, because there is little room: 1K, 10K.
    const tick = create('span', '', density.toLocaleString('en', { notation: 'compact' }))
    tick.style.left = `${strengthOf(density) * 100}%`
    ticks.append(tick)
  }

  let scale = start
  function update() {
    const { from, to } = scale
    least.value = String(from)
    most.value = String(to)
    const [low, high] = [from, to].map((level) => formatDensity(densityOf(level)))
    least.setAttribute('aria-valuetext', `${low} people per km²`)
    most.setAttribute('aria-valuetext', `${high} people per km²`)
    const colors = colorsOf(scale).map((color) => `rgb(${color.join()})`)
    const [start, end] = [from, to].map((level) => `${(level / LEVELS) * 100}%`)
    // Everything above the scale has its strongest color.
    bar.style.background = `linear-gradient(to right, transparent ${start}, ${colors[0]} ${start}, ${colors
      .slice(1, -1)
      .map((color, i) => `${color} ${((from + ((i + 1) * (to - from)) / (colors.length - 1)) / LEVELS) * 100}%`)
      .join()}, ${colors.at(-1)} ${end})`
    note.textContent = `Drag the ends to see emptier or busier places. Land with fewer than ${low} people per km² is blank.`
    reset.hidden = from === USUAL_SCALE.from && to === USUAL_SCALE.to
  }
  function change(next: Scale) {
    scale = next
    update()
    onChange(scale)
  }
  least.addEventListener('input', () => change({ ...scale, from: Math.min(Number(least.value), scale.to - NARROWEST) }))
  most.addEventListener('input', () => change({ ...scale, to: Math.max(Number(most.value), scale.from + NARROWEST) }))
  for (const input of [least, most]) input.addEventListener('change', onDone)
  reset.addEventListener('click', () => {
    change(USUAL_SCALE)
    onDone()
    // The button is gone now, so the keyboard goes on from the handle.
    least.focus()
  })
  update()
  const track = create('div', 'track-of-scale')
  track.append(bar, least, most)
  const title = create('div', 'title')
  title.append(create('strong', '', 'People per km²'), reset)
  root.append(title, track, ticks, note)
  return root
}

/** The box that shows or hides the borders and names of the states. */
function createStatesBox(checked: boolean, onChange: (visible: boolean) => void) {
  const label = create('label', 'states')
  const box = create('input', '')
  box.type = 'checkbox'
  box.checked = checked
  box.addEventListener('change', () => onChange(box.checked))
  label.append(box, 'Borders and names')
  return label
}

/** The buttons that choose where the population estimates come from. */
function createSources(onChange: (id: SourceId) => void) {
  const root = create('div', 'sources')
  const choices = create('div', '')
  choices.setAttribute('role', 'group')
  choices.setAttribute('aria-label', 'Where the estimates come from')
  const buttons = SOURCES.map((id) => {
    const button = create('button', '', ESTIMATES[id].name)
    button.type = 'button'
    button.addEventListener('click', () => onChange(id))
    return button
  })
  choices.append(...buttons)
  const about = create('p', '')
  about.setAttribute('role', 'status')
  root.append(create('strong', '', 'Estimates'), choices, about)
  return {
    root,
    choose(id: SourceId) {
      SOURCES.forEach((other, i) => buttons[i].setAttribute('aria-pressed', String(other === id)))
      about.textContent = ESTIMATES[id].about
    },
    failed: (id: SourceId) => (about.textContent = `${ESTIMATES[id].name} could not load. Check your connection and try again.`),
  }
}

/** The buttons that change what the colors of the map show, and what the colors mean. */
export function createColoring(
  root: HTMLElement,
  isSmall: boolean,
  startScale: Scale,
  onChange: (coloring: Coloring) => void,
  onScale: (scale: Scale) => void,
  /** The visitor let go of the scale. */
  onScaled: () => void,
  onSource: (id: SourceId) => void,
  hasStates: boolean,
  onStates: (visible: boolean) => void,
) {
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-coloring]')]
  const details = root.querySelector('details')!
  const summary = root.querySelector('summary')!
  const legend = root.querySelector<HTMLElement>('.legend')!
  // A phone has no room for both the map and what its colors mean.
  details.open = !isSmall
  // These stay in place while the year changes, so that a handle can be dragged while the map plays.
  const [doubt, source] = [create('p', ''), create('p', '')]
  const sources = createSources(onSource)
  let shown: SourceId = 'hyde'
  const key = [doubt, createStatesBox(hasStates, onStates), sources.root, createScale(startScale, onScale, onScaled), create('p', '', 'Click or tap land without a state to count the people around it.'), source]
  for (const button of buttons) button.addEventListener('click', () => onChange(button.dataset.coloring as Coloring))

  return {
    /** Shows where the estimates come from. */
    source(id: SourceId) {
      shown = id
      sources.choose(id)
    },
    /** Says that estimates could not load. */
    failed: sources.failed,
    choose(coloring: Coloring) {
      for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.coloring === coloring))
      details.hidden = coloring === 'borders'
    },
    /**
     * How many people lived in the world in a year, which shows even while the key is closed, and what the colors mean.
     * The picture on the map can be of another year.
     */
    population(year: number, world: number, pictured: number) {
      const isVeryRough = year < VERY_ROUGH_UNTIL
      const total = create('span', 'world')
      total.append(create('strong', '', `${formatPeople(world)} people`), create('span', '', `in the world in ${formatYear(year)}`))
      summary.replaceChildren(total)
      const others = otherEstimates(year)
      doubt.hidden = !others
      if (others) {
        const [lowest, highest] = others.map((people) => formatPeople(people).replace('About ', ''))
        doubt.replaceChildren(
          ...(isVeryRough ? [create('b', '', 'Very rough estimate.'), ' '] : []),
          `Others say ${lowest === highest ? `about ${lowest}` : `${lowest} to ${highest}`} (`,
          externalLink(WORLD_SOURCE.title, WORLD_SOURCE.url),
          ').',
        )
      }
      const about = pictured === year ? '' : ` The colors show ${formatYear(pictured)}, the closest estimate.`
      const { name, url, license } = ESTIMATES[shown]
      source.replaceChildren('Estimates from ', externalLink(name, url), ` (${license}).${about}`)
      if (doubt.parentElement !== legend) legend.replaceChildren(...key)
    },
    /** What the colors mean when they show religions. Only those on the map are listed. */
    religions(shown: Set<Group>, hasSeveral: boolean) {
      summary.replaceChildren('Colors')
      const list = create('ul', '')
      list.append(...GROUPS.filter(({ group }) => shown.has(group)).map(({ label, color }) => colorLabel(label, color)))
      const [a, b] = [GROUPS[0].color, GROUPS[1].color]
      if (hasSeveral) list.append(colorLabel('Several listed', `repeating-conic-gradient(${a} 0 25%, ${b} 0 50%) 0 0 / 10px 10px`))
      list.append(colorLabel('No data', '#d5d2c9'))
      legend.replaceChildren(list, ...(hasSeveral ? [create('p', '', 'Where shares are known, each religion has its share of the squares. Elsewhere all have the same, whatever their size.')] : []))
    },
  }
}
