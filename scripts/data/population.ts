import { readFile, writeFile } from 'node:fs/promises'
import { feature } from 'topojson-client'
import type { Feature, MultiPolygon, Polygon } from 'geojson'
import type { Population } from '../../src/population.ts'
import { repair, type TerritoryTopology } from '../../src/territories.ts'
import { addCover, createCounter, HEIGHT, moveAshore, type Spans, spansOf, WIDTH } from './grid.ts'
import { openHyde } from './hyde.ts'

const TERRITORIES = 'public/data/territories.topo.json'
const OUTPUT = 'public/data/population.json'
/** The years whose borders together show where land is, because no single year has a state everywhere. */
const LAND_YEARS = [1000, 1700, 1914, 1960, 2023]

/** The estimates are far less exact than this, and shorter numbers make a smaller file. */
const round = (people: number) => Number(people.toPrecision(3))

const topology: TerritoryTopology = JSON.parse(await readFile(TERRITORIES, 'utf8'))
const shapes = repair(topology.objects.territories.geometries)
const spans: Spans[] = shapes.map((shape) => spansOf((feature(topology, shape) as Feature<Polygon | MultiPolygon>).geometry))

const cover = new Float32Array(WIDTH * HEIGHT)
for (const year of LAND_YEARS)
  addCover(cover, spans.filter((_, i) => shapes[i].properties.from <= year && year <= shapes[i].properties.to))
const target = moveAshore(cover)

const hyde = await openHyde()
const first = Math.min(...shapes.map(({ properties }) => properties.from))
// The estimate before the first border is needed too, to fill the years in between.
const start = hyde.years.findLastIndex((year) => year <= first)
const years = hyde.years.slice(start)

const world: number[] = []
const people: number[][] = shapes.map(({ properties: { from } }) => [Math.max(0, years.findLastIndex((year) => year <= from))])
const ends = shapes.map(({ properties: { to } }) => {
  const after = years.findIndex((year) => year >= to)
  return after === -1 ? years.length - 1 : after
})
for (const [step, year] of years.entries()) {
  const cells = hyde.read(start + step)
  world.push(round(cells.reduce((sum, count) => (count > 0 ? sum + count : sum), 0)))
  const count = createCounter(cells, cover, target)
  shapes.forEach((_, i) => {
    if (people[i][0] <= step && step <= ends[i]) people[i].push(round(count(spans[i])))
  })
  console.log(`${year}: ${world.at(-1)!.toLocaleString('en')} people in the world`)
}
hyde.close()

await writeFile(OUTPUT, JSON.stringify({ years, world, people } satisfies Population))
console.log(`Wrote the population of ${people.length} territories to ${OUTPUT}`)
