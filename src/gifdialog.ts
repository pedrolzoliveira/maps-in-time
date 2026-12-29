import { countGif } from './counter.ts'
import { makeGif } from './gifmaker.ts'
import { createPicture, loadFonts, WHOLE_WORLD, type World } from './gifpicture.ts'
import { gifDelays, gifYears } from './gifyears.ts'
import { isColoring } from './coloring.ts'
import { type Scale, USUAL_SCALE } from './heat.ts'
import type { Coloring } from './map.ts'
import type { Box } from './territories.ts'
import { FIRST_YEAR, formatYear, LAST_YEAR, parseYear } from './timeline.ts'

/** What the form starts with. */
export interface Start {
  from: number
  to: number
  coloring: Coloring
  /** What the colors of the population cover. */
  scale: Scale
  /** Whether to start with the part of the world on the screen instead of all of it. */
  here: boolean
}

const formatSize = (bytes: number) => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toFixed(1)} MB`)

/** The window where a visitor picks years, a view and an area, and gets a GIF of them. */
export function createGifDialog(dialog: HTMLDialogElement, world: World, viewOf: () => Box) {
  const form = dialog.querySelector('form')!
  const find = <T extends HTMLElement>(selector: string) => dialog.querySelector<T>(selector)!
  const [from, to] = [find<HTMLInputElement>('[name=from]'), find<HTMLInputElement>('[name=to]')]
  const options = find<HTMLFieldSetElement>('fieldset')
  const frame = find('.picture')
  const about = find('.about')
  const make = find<HTMLButtonElement>('.make')
  const again = find<HTMLButtonElement>('.again')
  const progress = find<HTMLProgressElement>('progress')
  const download = find<HTMLAnchorElement>('.download')

  let here: Box = WHOLE_WORLD
  let scale = USUAL_SCALE
  let job: AbortController | undefined
  let result: string | undefined

  function read() {
    const data = new FormData(form)
    const coloring = data.get('coloring') as string
    const last = lastOf(coloring)
    const [first, end] = [from, to].map(({ value }) => parseYear(value))
    if (!isColoring(coloring) || first === undefined || end === undefined) return
    return { coloring, box: data.get('area') === 'here' ? here : WHOLE_WORLD, from: first, to: Math.min(end, last) }
  }
  /** The population estimates end earlier than the borders. */
  const lastOf = (coloring: string) => (coloring === 'population' ? world.source.heatYears.at(-1)! : LAST_YEAR)

  /** Goes back from a finished or canceled GIF to the options. */
  function reset() {
    job?.abort()
    job = undefined
    if (result) URL.revokeObjectURL(result)
    result = undefined
    options.disabled = false
    progress.hidden = download.hidden = again.hidden = true
    make.hidden = false
    make.textContent = 'Make the GIF'
  }

  let latest: symbol | undefined
  /** Shows the last year of the GIF, and says how long it will play. */
  async function preview() {
    const token = (latest = Symbol())
    const chosen = read()
    make.disabled = !chosen || chosen.from > chosen.to
    if (!chosen) return void (about.textContent = `Type years from ${formatYear(FIRST_YEAR)} to ${formatYear(LAST_YEAR)}, such as 1800 or 500 BCE.`)
    if (chosen.from > chosen.to) return void (about.textContent = `The first year can’t be after ${formatYear(chosen.to)}.`)
    const years = gifYears(chosen.from, chosen.to)
    const seconds = Math.round(gifDelays(years.length).reduce((sum, delay) => sum + delay, 0) / 1000)
    const isEvery = years.every((year, i) => !i || year - years[i - 1] <= (years[i - 1] === -1 ? 2 : 1))
    about.textContent = `${isEvery ? 'Shows every year' : 'Skips some years to stay short'}, and plays for ${seconds} seconds.${
      to.value && parseYear(to.value)! > chosen.to ? ` The population estimates end in ${formatYear(chosen.to)}.` : ''
    }`
    try {
      const picture = createPicture(world, chosen.coloring, chosen.box, years, scale)
      await picture.draw(chosen.to)
      if (token === latest) frame.replaceChildren(picture.canvas)
    } catch (error) {
      if (token === latest) fail(error)
    }
  }

  function fail(error: unknown) {
    console.error(error)
    reset()
    about.textContent = 'This did not work. Check your connection and try again.'
  }

  async function start() {
    const chosen = read()
    if (!chosen || chosen.from > chosen.to) return
    latest = undefined
    const years = gifYears(chosen.from, chosen.to)
    const own = (job = new AbortController())
    options.disabled = true
    make.textContent = 'Cancel'
    progress.hidden = false
    progress.max = years.length
    progress.value = 0
    about.textContent = 'Making the GIF…'
    try {
      const picture = createPicture(world, chosen.coloring, chosen.box, years, scale)
      frame.replaceChildren(picture.canvas)
      const gif = await makeGif(picture, years, (done) => (progress.value = done), own.signal)
      if (own.signal.aborted) return
      countGif()
      reset()
      result = URL.createObjectURL(gif)
      const image = new Image(picture.canvas.width, picture.canvas.height)
      image.src = result
      image.alt = `The map from ${formatYear(chosen.from)} to ${formatYear(chosen.to)}`
      frame.replaceChildren(image)
      options.disabled = true
      download.href = result
      download.download = `maps-in-time-${[chosen.coloring, formatYear(chosen.from), formatYear(chosen.to)].join('-').replaceAll(' ', '-').toLowerCase()}.gif`
      download.textContent = `Download (${formatSize(gif.size)})`
      about.textContent = 'Your GIF is ready.'
      download.hidden = again.hidden = false
      make.hidden = true
      download.focus()
    } catch (error) {
      // Canceling is not a failure.
      if (!own.signal.aborted) fail(error)
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    if (!job) return void start()
    reset()
    preview()
  })
  again.addEventListener('click', () => (reset(), preview()))
  let typing: number | undefined
  form.addEventListener('input', () => {
    clearTimeout(typing)
    typing = window.setTimeout(preview, 250)
  })
  form.addEventListener('change', ({ target }) => {
    const input = target as HTMLInputElement
    const year = input === from || input === to ? parseYear(input.value) : undefined
    if (year !== undefined) input.value = formatYear(year)
  })
  find('.close').addEventListener('click', () => dialog.close())
  // The Escape key closes only the window, and not also what is open behind it.
  dialog.addEventListener('keydown', (event) => event.stopPropagation())
  dialog.addEventListener('close', () => {
    clearTimeout(typing)
    latest = undefined
    reset()
    frame.replaceChildren()
  })

  return {
    async open({ from: first, to: last, coloring, scale: current, here: isHere }: Start) {
      scale = current
      from.value = formatYear(first)
      to.value = formatYear(last)
      find<HTMLInputElement>(`[value=${coloring}]`).checked = true
      find<HTMLInputElement>(`[value=${isHere ? 'here' : 'world'}]`).checked = true
      here = viewOf()
      reset()
      dialog.showModal()
      await loadFonts()
      preview()
    },
  }
}
