import { readFile, writeFile } from 'node:fs/promises'
import * as h5wasm from 'h5wasm/node'
import { feature } from 'topojson-client'
import type { Feature, MultiPolygon, Polygon } from 'geojson'
import type { Population } from '../../src/population.ts'
import { repair, type TerritoryTopology } from '../../src/territories.ts'
import { addCover, createCounter, HEIGHT, moveAshore, type Spans, spansOf, WIDTH } from './grid.ts'

const INPUT = 'data/raw/population.nc'
const TERRITORIES = 'public/data/territories.topo.json'
const OUTPUT = 'public/data/population.json'
/** The years whose borders together show where land is, because no single year has a state everywhere. */
const LAND_YEARS = [1000, 1700, 1914, 1960, 2023]

/** The estimates are far less exact than this, and shorter numbers make a smaller file. */
const round = (people: number) => Number(people.toPrecision(3))

/** The file counts days from 1 May of the year 1, in years of 365 days. Its year 0 is the year 1 here. */
const readYears = (days: ArrayLike<number>) => Array.from(days, (day) => Math.round(day / 365) + 1 || 1)

const topology: TerritoryTopology = JSON.parse(await readFile(TERRITORIES, 'utf8'))
const shapes = repair(topology.objects.territories.geometries)
const spans: Spans[] = shapes.map((shape) => spansOf((feature(topology, shape) as Feature<Polygon | MultiPolygon>).geometry))

const cover = new Float32Array(WIDTH * HEIGHT)
for (const year of LAND_YEARS)
  addCover(cover, spans.filter((_, i) => shapes[i].properties.from <= year && year <= shapes[i].properties.to))
const target = moveAshore(cover)

await h5wasm.ready
const file = new h5wasm.File(INPUT, 'r')
const grid = file.get('population') as h5wasm.Dataset
const all = readYears((file.get('time') as h5wasm.Dataset).value as Float32Array)
const first = Math.min(...shapes.map(({ properties }) => properties.from))
// The estimate before the first border is needed too, to fill the years in between.
const start = all.findLastIndex((year) => year <= first)
const years = all.slice(start)

const world: number[] = []
const people: number[][] = shapes.map(({ properties: { from } }) => [Math.max(0, years.findLastIndex((year) => year <= from))])
const ends = shapes.map(({ properties: { to } }) => {
  const after = years.findIndex((year) => year >= to)
  return after === -1 ? years.length - 1 : after
})
for (const [step, year] of years.entries()) {
  const cells = grid.slice([[start + step, start + step + 1], [], []]) as Float32Array
  world.push(round(cells.reduce((sum, count) => (count > 0 ? sum + count : sum), 0)))
  const count = createCounter(cells, cover, target)
  shapes.forEach((_, i) => {
    if (people[i][0] <= step && step <= ends[i]) people[i].push(round(count(spans[i])))
  })
  console.log(`${year}: ${world.at(-1)!.toLocaleString('en')} people in the world`)
}
file.close()

await writeFile(OUTPUT, JSON.stringify({ years, world, people } satisfies Population))
console.log(`Wrote the population of ${people.length} territories to ${OUTPUT}`)
