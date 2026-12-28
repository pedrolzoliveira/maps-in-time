import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson'
import type { Occupied } from './control.ts'
import type { Disputes } from './disputes.ts'
import type { State } from './empires.ts'
import { RADIANS, ringsOf } from './geometry.ts'
import type { Color } from './gifencoder.ts'
import { colorOf, LEVELS, NORTH, SOUTH, strengthOf, TICKS } from './heat.ts'
import { contains } from './history.ts'
import type { Coloring } from './map.ts'
import { PALETTE } from './palette.ts'
import { formatPeople } from './population.ts'
import { GROUPS, type Part, toSquares } from './religions.ts'
import type { Box, Snapshot } from './territories.ts'
import { formatYear } from './timeline.ts'

type Shape = Polygon | MultiPolygon

/** Everything that the pictures show. */
export interface World {
  ground: FeatureCollection
  territories: State[]
  boxOf(index: number): Box
  at(year: number): Snapshot
  occupied: Occupied
  disputes: Disputes
  /** The groups of religions of a territory. */
  beliefsOf(index: number, year: number): Part[]
  /** The years that have a picture of where people lived, and where that picture is. */
  heatYears: number[]
  heatUrl(year: number): string
  /** How many people lived in the world. */
  peopleIn(year: number): number
}

/** The border data leaves out the tip of Siberia past 180°, so the world ends there. */
export const WHOLE_WORLD: Box = [-169, -56, 180, 77]
/** The longest side of the map, in pixels. */
const LONGEST = 1080
/** Beyond this the map stretches without end. */
const POLE = 85

const [SEA, LAND, PAPER, INK, FAINT, NO_DATA] = ['#dbe4e6', '#f1eee4', '#fbfaf5', '#2b2f33', '#5d5f5c', '#d5d2c9']
const ACCENT = '#8a3f2b'
const HALO = 'rgba(251, 250, 245, 0.75)'
const SANS = '"Alegreya Sans", sans-serif'
const SERIF = 'Alegreya, serif'
const [MADE_WITH, SITE] = ['Made with', 'mapsintime.org']

const BORDER_CREDIT = 'Approximate borders from Cliopatria, CC BY 4.0, simplified.'
const LAND_CREDIT = 'Land from Natural Earth.'
const CREDITS: Record<Coloring, string> = {
  borders: `${BORDER_CREDIT} ${LAND_CREDIT}`,
  population: `Population estimates from HYDE 3.3, CC BY 4.0. ${LAND_CREDIT}`,
  religions: `Religions from Wikipedia, CC BY-SA 4.0, and Wikidata. ${BORDER_CREDIT} ${LAND_CREDIT}`,
}
const HEAT_NOTE = 'Estimated every 1,000 years until 1 CE, every 100 until 1700, then every 10. Steady change in between.'

/**
 * People per km² and their color. These change fastest where most people live, so that the growth since 1800 shows
 * while a GIF plays, more than it would with the colors of the site.
 */
const CROWDS: [density: number, color: Color][] = [
  [0.3, [252, 236, 184]], [4, [248, 200, 104]], [20, [238, 138, 60]], [70, [212, 62, 48]],
  [200, [160, 24, 92]], [600, [88, 26, 124]], [3000, [22, 10, 54]],
]
/** The color of a level of the heat map, from 0 to LEVELS - 1. */
export function crowdColor(level: number): Color {
  const strength = level / (LEVELS - 1)
  const next = Math.max(1, CROWDS.findIndex(([density], i) => i === CROWDS.length - 1 || strengthOf(density) >= strength))
  const [[low, before], [high, after]] = [CROWDS[next - 1], CROWDS[next]]
  const passed = Math.min(1, (strength - strengthOf(low)) / (strengthOf(high) - strengthOf(low)))
  return before.map((value, i) => Math.round(value + (after[i] - value) * passed)) as Color
}

const toColor = (hex: string): Color => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as Color
const mercator = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (Math.max(-POLE, Math.min(POLE, lat)) * RADIANS) / 2)) / RADIANS

/** The fonts have to be ready before anything is drawn. The letters pull in the extended set. */
export const loadFonts = () =>
  Promise.all([document.fonts.load(`500 16px ${SANS}`, 'aāễ'), document.fonts.load('700 16px Alegreya', '1')])

function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return [canvas, canvas.getContext('2d', { willReadFrequently: true })!] as const
}

/** Splits a text into lines that satisfy a test. A single word that doesn't stays whole. */
export function wrap(text: string, fits: (line: string) => boolean): string[] {
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const longer = `${lines.at(-1)} ${word}`
    if (lines.length && fits(longer)) lines[lines.length - 1] = longer
    else lines.push(word)
  }
  return lines
}

/** Splits a text into as few lines as fit, and makes them about equally long. */
export function balance(text: string, room: number, widthOf: (line: string) => number): string[] {
  const within = (most: number) => wrap(text, (line) => widthOf(line) <= most)
  const fewest = within(room)
  let lines = fewest
  for (let most = room * 0.95; most > room / 4; most *= 0.95) {
    const narrower = within(most)
    if (narrower.length > fewest.length) break
    lines = narrower
  }
  return lines
}

interface Area {
  x0: number
  y0: number
  x1: number
  y1: number
}
const overlap = (a: Area, b: Area) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0

/** Draws the years of one GIF. The key covers all of the years, so that it stays the same. */
export function createPicture(world: World, coloring: Coloring, [west, south, east, north]: Box, years: number[]) {
  const span = Math.min(360, east - west)
  const [top, bottom] = [mercator(north), mercator(south)]
  /** Pixels per degree at the equator. */
  const scale = LONGEST / Math.max(span, top - bottom)
  const [width, mapHeight] = [Math.round(span * scale), Math.round((top - bottom) * scale)]
  const xOf = (lng: number) => (lng - west) * scale
  const yOf = (lat: number) => (top - mercator(lat)) * scale
  /** The map can be moved around the world, so a shape may have to move with it. */
  const TURNS = [-360, 0, 360]
  const isInView = ([w, s, e, n]: Box) => n > south && s < north && TURNS.some((turn) => e + turn > west && w + turn < west + span)

  // Texts are smaller on a narrow picture.
  const size = (most: number) => Math.max(Math.min(most, 16), Math.round(most * Math.min(1, width / 1000)))
  const margin = size(24)

  const [canvas, context] = canvasOf(width, mapHeight)

  /** What the colors and stripes mean. */
  function keyItems(): [label: string, fill: string | CanvasPattern][] {
    if (coloring === 'population') return []
    const spans = { from: years[0], to: years.at(-1)! }
    const occurs = ({ from, to }: { from: number; to: number }) => from <= spans.to && to >= spans.from && years.some((year) => from <= year && year <= to)
    if (coloring === 'borders') {
      const isShown = ({ geometry, properties }: { geometry: MultiPolygon; properties: { from: number; to: number } }) =>
        occurs(properties) && isInView(boxOfShape(geometry))
      return [
        ...(world.occupied.features.some(isShown) ? [['Occupied land', light] as [string, CanvasPattern]] : []),
        ...(world.disputes.features.some(isShown) ? [['Disputed territory', dark] as [string, CanvasPattern]] : []),
      ]
    }
    const groups = new Set<string>()
    let [hasSeveral, hasNone] = [false, false]
    world.territories.forEach((territory, index) => {
      if (!occurs(territory) || !isInView(world.boxOf(index))) return
      for (const year of years) {
        if (year < territory.from || year > territory.to) continue
        const parts = world.beliefsOf(index, year)
        for (const { group } of parts) groups.add(group)
        hasSeveral ||= parts.length > 1
        hasNone ||= !parts.length
      }
    })
    return [
      ...GROUPS.filter(({ group }) => groups.has(group)).map(({ label, color }): [string, string] => [label, color]),
      ...(hasSeveral ? [['Several listed', mosaic([[GROUPS[0].color, GROUPS[1].color], [GROUPS[1].color, GROUPS[0].color]])] as [string, CanvasPattern]] : []),
      ...(hasNone ? [['No data', NO_DATA] as [string, string]] : []),
    ]
  }

  function boxOfShape(shape: Shape): Box {
    const box: Box = [Infinity, Infinity, -Infinity, -Infinity]
    for (const [ring] of shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates)
      for (const [lng, lat] of ring) {
        box[0] = Math.min(box[0], lng)
        box[1] = Math.min(box[1], lat)
        box[2] = Math.max(box[2], lng)
        box[3] = Math.max(box[3], lat)
      }
    return box
  }

  interface Paths {
    fill: Path2D
    line: Path2D
  }
  function pathsOf(shape: Shape): Paths {
    const paths = { fill: new Path2D(), line: new Path2D() }
    for (const ring of ringsOf(shape)) {
      const box = boxOfShape({ type: 'Polygon', coordinates: [ring] })
      for (const turn of TURNS) {
        if (!(box[3] > south && box[1] < north && box[2] + turn > west && box[0] + turn < west + span)) continue
        ring.forEach(([lng, lat], i) => {
          const [x, y] = [xOf(lng + turn), yOf(lat)]
          // The 180° line is a cut in the data, not a border.
          const isCut = i > 0 && [lng, ring[i - 1][0]].every((side) => Math.abs(Math.abs(side) - 180) < 0.05)
          paths.fill[i ? 'lineTo' : 'moveTo'](x, y)
          paths.line[i && !isCut ? 'lineTo' : 'moveTo'](x, y)
        })
        paths.fill.closePath()
      }
    }
    return paths
  }
  // Only the shapes of the last picture are kept, because a long GIF goes through thousands.
  let known = new Map<Shape, Paths>()
  let used = new Map<Shape, Paths>()
  function keep(shape: Shape) {
    const paths = known.get(shape) ?? used.get(shape) ?? pathsOf(shape)
    used.set(shape, paths)
    return paths
  }

  /** A pattern of squares, given their color by column and row. */
  function pattern(columns: number, rows: number, square: number, color: (x: number, y: number) => string | undefined) {
    const [tile, on] = canvasOf(columns * square, rows * square)
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < columns; x++) {
        const fill = color(x, y)
        if (!fill) continue
        on.fillStyle = fill
        on.fillRect(x * square, y * square, square, square)
      }
    return context.createPattern(tile, 'repeat')!
  }
  const light = pattern(8, 8, 1, (x, y) => ((x - y + 8) % 8 < 3 ? HALO : undefined))
  const dark = pattern(8, 8, 1, (x, y) => ((x + y) % 8 < 2 ? 'rgba(43, 47, 51, 0.6)' : undefined))
  const mosaics = new Map<string, CanvasPattern>()
  function mosaic(rows: string[][]) {
    const name = rows.join(';')
    if (!mosaics.has(name)) mosaics.set(name, pattern(rows[0].length, rows.length, 5, (x, y) => rows[y][x]))
    return mosaics.get(name)!
  }

  /** The strip below the map, with the key and the credits. Without a canvas it only measures how tall it is. */
  function drawStrip(items: ReturnType<typeof keyItems>, on?: CanvasRenderingContext2D) {
    const pen = on ?? context
    let y = mapHeight + size(14)
    const text = (content: string, most: number, color: string) => {
      pen.font = `500 ${size(most)}px ${SANS}`
      pen.textAlign = 'center'
      pen.textBaseline = 'middle'
      for (const line of balance(content, width - 2 * margin, (line) => pen.measureText(line).width)) {
        if (on) {
          on.fillStyle = color
          on.fillText(line, width / 2, y + size(most) * 0.6)
        }
        y += size(most) * 1.2
      }
    }

    if (coloring === 'population') {
      const [long, tall] = [Math.min(size(440), width - 4 * margin), size(14)]
      const x = Math.round((width - long) / 2)
      text('People per km²', 20, INK)
      y += size(4)
      if (on) {
        for (let level = 0; level < LEVELS; level++) {
          const [from, to] = [level, level + 1].map((edge) => Math.round(x + (long * edge) / LEVELS))
          on.fillStyle = `rgb(${crowdColor(level).join()})`
          on.fillRect(from, y, to - from, tall)
        }
        on.fillStyle = INK
        for (const density of TICKS) on.fillText(density.toLocaleString('en'), x + strengthOf(density) * long, y + tall + size(13))
      }
      y += tall + size(32)
    }

    if (items.length) {
      const [box, tall] = [size(26), size(18)]
      pen.font = `500 ${size(20)}px ${SANS}`
      const rows: { items: typeof items; wide: number }[] = [{ items: [], wide: -margin }]
      for (const item of items) {
        const wide = box + size(8) + pen.measureText(item[0]).width + margin
        if (rows.at(-1)!.items.length && rows.at(-1)!.wide + wide > width - 2 * margin) rows.push({ items: [], wide: -margin })
        rows.at(-1)!.items.push(item)
        rows.at(-1)!.wide += wide
      }
      for (const row of rows) {
        let x = Math.round((width - row.wide) / 2)
        if (on) {
          on.textAlign = 'left'
          on.textBaseline = 'middle'
          for (const [label, fill] of row.items) {
            // Stripes lie on the color of a state.
            on.fillStyle = PALETTE[coloring === 'borders' && fill === dark ? 7 : 2]
            on.fillRect(x, y, box, tall)
            on.fillStyle = fill
            on.fillRect(x, y, box, tall)
            on.fillStyle = INK
            on.fillText(label, x + box + size(8), y + tall / 2 + 1)
            x += box + size(8) + on.measureText(label).width + margin
          }
        }
        y += size(28)
      }
      y += size(4)
    }

    text(CREDITS[coloring], 22, INK)
    if (coloring === 'population') text(HEAT_NOTE, 17, FAINT)
    return Math.ceil(y + size(12))
  }

  const items = keyItems()
  const height = drawStrip(items)
  canvas.height = height
  const [still, on] = canvasOf(width, height)
  on.fillStyle = SEA
  on.fillRect(0, 0, width, mapHeight)
  on.fillStyle = LAND
  for (const { geometry } of world.ground.features) on.fill(pathsOf(geometry as Shape).fill, 'evenodd')
  on.fillStyle = PAPER
  on.fillRect(0, mapHeight, width, height - mapHeight)
  drawStrip(items, on)

  const yearSize = size(64)
  const digitWidth = yearSize * 0.485
  const madeSize = size(24)
  const madeRight = width - size(16)
  const madeBase = mapHeight - size(18)
  context.font = `700 ${madeSize}px ${SANS}`
  const siteWidth = context.measureText(SITE).width + madeSize / 4
  context.font = `500 ${madeSize}px ${SANS}`
  const madeWidth = context.measureText(MADE_WITH).width + siteWidth
  /** Names of states keep away from the year and from the address of the site. */
  const reservedIn = (year: number): Area[] => [
    { x0: 0, y0: mapHeight - yearSize * 1.2, x1: margin * 1.5 + digitWidth * formatYear(year).length * 1.1, y1: mapHeight },
    { x0: madeRight - madeWidth - margin / 2, y0: madeBase - madeSize * 1.2, x1: width, y1: mapHeight },
  ]

  /** Dark text with a light edge, so that it can be read on any color. */
  function write(text: string, x: number, y: number, edge: number, color = INK) {
    context.lineJoin = 'round'
    context.strokeStyle = HALO
    context.lineWidth = edge
    context.strokeText(text, x, y)
    context.fillStyle = color
    context.fillText(text, x, y)
  }

  /** Where each name was in the last picture. */
  let places = new Map<string, [number, number]>()
  function drawNames({ borders, labels }: Snapshot, year: number) {
    const taken = reservedIn(year)
    const next: typeof places = new Map()
    const names = labels.features
      .map(({ geometry, properties: { name, size } }, i) => ({ name, size, shape: borders.features[i].geometry, spot: geometry.coordinates as [number, number] }))
      // The largest go first. Names that were there already go before slightly larger ones, so that they don't flicker.
      .sort((a, b) => rankOf(b) - rankOf(a))
    function rankOf({ name, size }: { name: string; size: number }) {
      return size * (places.has(name) ? 1.6 : 1)
    }
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    for (const { name, size, shape, spot } of names) {
      const wide = Math.sqrt(size) * scale
      // From here on the data has so many states that the names would cover them.
      if (next.has(name) || (year >= 1800 && wide < 15)) continue
      const old = places.get(name)
      const place = old && contains(shape, old) ? old : spot
      const turn = TURNS.find((turn) => place[0] + turn >= west && place[0] + turn <= west + span)
      if (turn === undefined) continue
      const font = Math.round(14 + Math.min(1, wide / 155) * 8)
      const lines = wrap(name, (line) => line.length <= 13)
      context.font = `500 ${font}px ${SANS}`
      const half = Math.max(...lines.map((line) => context.measureText(line).width)) / 2 + 3
      const x = Math.round(Math.max(half, Math.min(width - half, xOf(place[0] + turn))))
      const y = Math.round(yOf(place[1]))
      const tall = (lines.length * font) / 2 + 2
      const area = { x0: x - half, y0: y - tall, x1: x + half, y1: y + tall }
      if (area.y0 < 0 || area.y1 > mapHeight || taken.some((other) => overlap(area, other))) continue
      taken.push(area)
      next.set(name, place)
      lines.forEach((line, i) => write(line, x, y + (i - (lines.length - 1) / 2) * font, 2.6))
    }
    places = next
  }

  function drawStates(year: number) {
    const snapshot = world.at(year)
    const { features } = snapshot.borders
    used = new Map()
    context.save()
    context.beginPath()
    context.rect(0, 0, width, mapHeight)
    context.clip()
    for (const { geometry, properties: { color, index } } of features) {
      const rows = coloring === 'religions' ? toSquares(world.beliefsOf(index, year)).map((row) => row.map((group) => GROUPS.find((other) => other.group === group)!.color)) : [[color]]
      context.fillStyle = !rows.length ? NO_DATA : rows[0].length > 1 ? mosaic(rows) : rows[0][0]
      context.fill(keep(geometry).fill, 'evenodd')
    }
    if (coloring === 'borders') {
      const marks = [[world.occupied.features, light], [world.disputes.features, dark]] as const
      for (const [lands, stripes] of marks) {
        context.fillStyle = stripes
        for (const { geometry, properties: { from, to } } of lands) if (from <= year && year <= to) context.fill(keep(geometry).fill, 'evenodd')
      }
    }
    context.strokeStyle = PAPER
    context.lineWidth = 0.9
    context.lineJoin = 'round'
    for (const { geometry } of features) context.stroke(keep(geometry).line)
    drawNames(snapshot, year)
    context.restore()
    known = used
  }

  const heat = coloring === 'population' ? createHeat(world, width, mapHeight, [west / 360 + 0.5, (mercator(NORTH) - top) / 360, 1 / (360 * scale)]) : undefined

  return {
    canvas,
    /** The colors that cover the most. */
    colors: [
      SEA, LAND, PAPER, INK,
      ...(coloring === 'borders' ? PALETTE : coloring === 'religions' ? [...GROUPS.map(({ color }) => color), NO_DATA] : []),
    ].map(toColor).concat(heat ? Array.from({ length: LEVELS }, (_, level) => crowdColor(level)) : []),
    async draw(year: number) {
      // Fetched first, so that the last picture stays until this one is ready.
      const people = await heat?.(year)
      context.drawImage(still, 0, 0)
      if (people) context.drawImage(people, 0, 0)
      else drawStates(year)

      const [digits, era = ''] = formatYear(year).split(' ')
      const base = mapHeight - margin - (people ? size(38) : 0)
      context.font = `700 ${yearSize}px ${SERIF}`
      context.textBaseline = 'alphabetic'
      context.textAlign = 'center'
      // Each digit gets the same room, so the year stays still while it counts.
      ;[...digits].forEach((digit, i) => write(digit, margin + digitWidth * (i + 0.45), base, 5))
      context.textAlign = 'left'
      write(era, margin + digitWidth * (digits.length + 0.4), base, 5)
      context.font = `500 ${size(24)}px ${SANS}`
      if (people) write(`${formatPeople(world.peopleIn(year))} people in the world`, margin, mapHeight - margin, 4)
      context.textAlign = 'right'
      context.font = `700 ${madeSize}px ${SANS}`
      write(SITE, madeRight, madeBase, 3, ACCENT)
      context.font = `500 ${madeSize}px ${SANS}`
      write(MADE_WITH, madeRight - siteWidth, madeBase, 3)
      return context.getImageData(0, 0, width, height).data
    },
  }
}

/**
 * Draws where people lived in any year, with steady change between the years that have a picture.
 * The view says where the map starts in those pictures, and how far a pixel goes, in parts of the width of the world.
 */
function createHeat({ heatYears, heatUrl }: World, width: number, height: number, [left, up, step]: [number, number, number]) {
  const [layer, context] = canvasOf(width, height)
  const image = context.createImageData(width, height)
  const pixels = new Uint32Array(image.data.buffer)
  // The bytes of a color, in the order that this device reads them as one number.
  const packed = ([red, green, blue]: Color) => new Uint32Array(new Uint8Array([red, green, blue, 255]).buffer)[0]
  const paint = (paletteOf: (level: number) => Color) => [0, ...Array.from({ length: LEVELS }, (_, level) => packed(paletteOf(level)))]
  const colors = paint(crowdColor)
  // The pictures have the colors of the site, which tell the levels.
  const levels = new Map(paint(colorOf).map((color, level) => [color, level]))
  const loaded = new Map<number, Promise<Float32Array>>()

  async function load(year: number): Promise<Float32Array> {
    const response = await fetch(heatUrl(year))
    if (!response.ok) throw new Error(`The population of ${year} failed to load: ${response.status}`)
    const bitmap = await createImageBitmap(await response.blob())
    const { width: wide, height: high } = bitmap
    const [, on] = canvasOf(wide, high)
    on.drawImage(bitmap, 0, 0)
    bitmap.close()
    const source = new Uint32Array(on.getImageData(0, 0, wide, high).data.buffer)
    const levelAt = Uint8Array.from(source, (color) => levels.get(color) ?? 0)
    const result = new Float32Array(width * height)
    // The pixels of the picture that each pixel of the map covers, at least one.
    const edges = (count: number, start: number, size: number) =>
      Array.from({ length: count }, (_, i) => {
        const first = Math.floor((start + i * step) * size)
        return [first, Math.max(first + 1, Math.round((start + (i + 1) * step) * size))] as const
      })
    const columns = edges(width, left, wide)
    const rows = edges(height, up, (high * 360) / (mercator(NORTH) - mercator(SOUTH)))
    for (let y = 0; y < height; y++) {
      const [top, bottom] = rows[y]
      for (let x = 0; x < width; x++) {
        const [first, end] = columns[x]
        let sum = 0
        let peopled = 0
        for (let row = Math.max(0, top); row < Math.min(high, bottom); row++) {
          for (let column = first; column < end; column++) {
            const level = levelAt[row * wide + ((column + wide) % wide)]
            sum += level
            if (level) peopled++
          }
        }
        if (peopled && peopled * 2 >= (bottom - top) * (end - first)) result[y * width + x] = sum / peopled
      }
    }
    return result
  }

  function levelsOf(year: number) {
    const known = loaded.get(year)
    if (known) return known
    // Playing only ever needs the pictures before and after a year.
    if (loaded.size > 1) loaded.delete(loaded.keys().next().value!)
    const loading = load(year)
    loaded.set(year, loading)
    loading.catch(() => loaded.delete(year))
    return loading
  }

  return async (year: number) => {
    const after = Math.max(1, heatYears.findIndex((known) => known >= year))
    const [from, to] = year >= heatYears.at(-1)! ? heatYears.slice(-2) : [heatYears[after - 1], heatYears[after]]
    const passed = Math.min(1, (year - from) / (to - from))
    const [before, later] = [await levelsOf(from), await levelsOf(to)]
    for (let i = 0; i < pixels.length; i++) {
      pixels[i] = colors[Math.min(LEVELS, Math.floor(before[i] + (later[i] - before[i]) * passed + 0.5))]
    }
    context.putImageData(image, 0, 0)
    return layer
  }
}
