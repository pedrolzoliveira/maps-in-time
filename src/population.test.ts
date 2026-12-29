import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { countPeople, countWorld, formatPeople, otherEstimates, type Population } from './population.ts'
import { atlas, groupEmpires, type TerritoryTopology } from './territories.ts'

const load = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, 'utf8'))
const borders: TerritoryTopology = load('territories.topo.json')
const population: Population = load('population.json')
const stadester: Population = load('stadester/population.json')
const topology = groupEmpires(borders)
const territories = topology.objects.territories.geometries.map(({ properties }) => properties)
const { landsOf } = atlas(topology)
const count = (name: string, year: number, from = population) => countPeople(from, landsOf(name, year).map((i) => territories[i]), year)!

test('the population files fit the borders', () => {
  // If this fails, run `npm run data:population` after `npm run data:prepare`.
  const shapes = borders.objects.territories.geometries
  for (const { years, people } of [population, stadester]) {
    assert.equal(people.length, shapes.length)
    people.forEach(([first, ...counts], i) => {
      const { from, to } = shapes[i].properties
      assert.ok(years[first] <= from || first === 0)
      assert.ok(years[first + counts.length - 1] >= Math.min(to, years.at(-1)!))
    })
  }
})

test('counts are close to published ones', () => {
  const near = (name: string, year: number, millions: number, sources = [population, stadester]) => {
    for (const source of sources) {
      const { people } = count(name, year, source)
      assert.ok(Math.abs(people / 1e6 / millions - 1) < 0.12, `${name}: ${people}`)
    }
  }
  near('Republic of India', 2023, 1438)
  near('Japan', 2023, 124)
  // Small places don't line up as well with the cells of the other one.
  near('Republic of Singapore', 2023, 5.9, [population])
  near('Qing Dynasty', 1800, 300)
})

test('an empire counts the people of all its parts', () => {
  assert.ok(count('British Empire', 1920).people > count('British Raj', 1920).people + count('United Kingdom', 1920).people)
})

test('fills the years between two estimates and keeps the last one', () => {
  const small: Population = { years: [1000, 1100], world: [100, 400], people: [[0, 10, 40]] }
  const state = [{ name: 'A', from: 1000, to: 2026, row: 0 }]
  assert.equal(countPeople(small, state, 1050)!.people, 20)
  assert.deepEqual(countPeople(small, state, 1200), { people: 40, share: 0.1, year: 1100 })
  assert.equal(countPeople(small, [], 1050), undefined)
})

test('writes a rough number', () => {
  assert.equal(formatPeople(302_100_000), 'About 300 million')
  assert.equal(formatPeople(1_420_000_000), 'About 1.4 billion')
  assert.equal(formatPeople(46_300), 'About 46,000')
  assert.equal(formatPeople(999_999), 'About 1 million')
  assert.equal(formatPeople(400), 'Fewer than 1,000')
})

test('tells how many people lived in the world, and what others estimate', () => {
  const millions = (people: number) => Math.round(people / 1e6)
  assert.equal(millions(countWorld(population, 2026)), 7860)
  assert.equal(millions(countWorld(population, -3400)), 37)
  assert.deepEqual(otherEstimates(1)!.map(millions), [170, 400])
  // Between 7 million in 4000 BCE and 14 million in 3000 BCE.
  assert.deepEqual(otherEstimates(-3400)!.map(millions), [11, 11])
  assert.equal(otherEstimates(1951), undefined)
})
