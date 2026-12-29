import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { deflateSync } from 'node:zlib'
import { COLUMNS as WIDE, ROWS as HIGH, toByte } from '../../src/around.ts'
import { LEVELS, NORTH, SOUTH, strengthOf } from '../../src/heat.ts'
import { FIRST_YEAR } from '../../src/timeline.ts'
import { HEIGHT, WIDTH } from './grid.ts'
import { openSources } from './people.ts'
import { encodePng } from './png.ts'

/** Two cells of the grid for each pixel. */
const SCALE = 2
const COLUMNS = WIDTH / SCALE

const RADIANS = Math.PI / 180
/** How far north a latitude is on the map, which stretches the land near the poles. */
const mercator = (latitude: number) => Math.log(Math.tan(Math.PI / 4 + (latitude * RADIANS) / 2))
const latitudeOf = (y: number) => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / RADIANS
const [TOP, BOTTOM] = [mercator(NORTH), mercator(SOUTH)]
const ROWS = Math.round((COLUMNS * (TOP - BOTTOM)) / (2 * Math.PI))
/** The rows of the grid that each row of pixels starts at. */
const edges = Array.from({ length: ROWS + 1 }, (_, y) => ((90 - latitudeOf(TOP - ((TOP - BOTTOM) * y) / ROWS)) / 180) * HEIGHT)

/** Square kilometers of a column of pixels from the north pole to a row of the grid. */
const EARTH_RADIUS = 6371
const areaTo = (row: number) => ((2 * Math.PI) / COLUMNS) * EARTH_RADIUS ** 2 * (1 - Math.sin((90 - (row / HEIGHT) * 180) * RADIANS))

function draw(cells: Float32Array): Buffer {
  const pixels = new Uint8Array(ROWS * COLUMNS)
  // The people north of each row of the grid, so that a row of pixels takes two lookups.
  const sums = new Float64Array(HEIGHT + 1)
  for (let x = 0; x < COLUMNS; x++) {
    for (let row = 0; row < HEIGHT; row++) {
      let people = 0
      for (let i = 0; i < SCALE; i++) people += Math.max(0, cells[row * WIDTH + x * SCALE + i])
      sums[row + 1] = sums[row] + people
    }
    const upTo = (row: number) => sums[Math.floor(row)] + (row % 1) * (sums[Math.floor(row) + 1] - sums[Math.floor(row)])
    for (let y = 0; y < ROWS; y++) {
      const strength = strengthOf((upTo(edges[y + 1]) - upTo(edges[y])) / (areaTo(edges[y + 1]) - areaTo(edges[y])))
      // Level 0 is for land with almost nobody.
      if (strength >= 0) pixels[y * COLUMNS + x] = 1 + Math.min(LEVELS - 1, Math.floor(strength * LEVELS))
    }
  }
  // As bright as the level. The site picks the colors, because visitors can change them.
  return encodePng(pixels, COLUMNS, Array.from({ length: LEVELS + 1 }, (_, level) => [level, level, level]))
}

/** Adds up the people in the larger cells. */
function gather(cells: Float32Array): Buffer {
  const sums = new Float64Array(WIDE * HIGH)
  const side = WIDTH / WIDE
  cells.forEach((people, i) => {
    if (people > 0) sums[Math.floor(i / WIDTH / side) * WIDE + Math.floor((i % WIDTH) / side)] += people
  })
  return deflateSync(Uint8Array.from(sums, toByte), { level: 9 })
}

for await (const { name, folder, years, read } of openSources()) {
  const pictures = `${folder}heat`
  /** The same people in larger cells, to count those around a place. */
  const counts = `${folder}people`
  const start = years.findLastIndex((year) => year <= FIRST_YEAR)
  const last = years.at(-1)!
  /** The years since 1950 look alike, so one in ten is enough. */
  const steps = years.map((year, step) => ({ year, step })).filter(({ year }, i) => i >= start && (year <= 1950 || year % 10 === 0 || year === last))

  for (const [own, type] of [[pictures, '.png'], [counts, '.bin']]) {
    await mkdir(own, { recursive: true })
    for (const file of await readdir(own)) if (file.endsWith(type)) await rm(`${own}/${file}`)
  }
  let [size, countSize] = [0, 0]
  for (const { year, step } of steps) {
    const cells = await read(step)
    const count = gather(cells)
    countSize += count.length
    await writeFile(`${counts}/${year}.bin`, count)
    const picture = draw(cells)
    size += picture.length
    await writeFile(`${pictures}/${year}.png`, picture)
  }
  await writeFile(`${folder}heat.json`, JSON.stringify(steps.map(({ year }) => year)))
  console.log(`${name}: ${steps.length} pictures of ${COLUMNS} by ${ROWS} pixels, ${(size / 1e6).toFixed(1)} MB, and ${(countSize / 1e6).toFixed(1)} MB of counts`)
}
