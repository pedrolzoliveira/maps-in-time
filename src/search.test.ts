import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Feature, MultiPolygon, Polygon } from 'geojson'
import { feature } from 'topojson-client'
import { ALIASES } from '../data/aliases.ts'
import { contains } from './history.ts'
import { createSearch, normalize } from './search.ts'
import { atlas, groupEmpires, type TerritoryTopology } from './territories.ts'

const topology = groupEmpires(JSON.parse(readFileSync('public/data/territories.topo.json', 'utf8')) as TerritoryTopology)
const territories = topology.objects.territories.geometries.map(({ properties }) => properties)
const search = createSearch(territories)
const names = (query: string) => search(query).map(({ entry }) => entry.name)

test('accents, apostrophes and case do not matter', () => {
  assert.equal(normalize("Hawaï'i"), 'hawaii')
  assert.equal(names('SAO TOME')[0], 'São Tomé and Príncipe')
  assert.equal(names('dai viet')[0], 'Đại Việt')
})

test('every name in the data finds itself first', () => {
  for (const name of new Set(territories.map(({ name }) => name))) {
    assert.equal(normalize(names(name)[0]), normalize(name))
  }
})

test('a common name finds the country of today first', () => {
  assert.equal(names('Germany')[0], 'Federated Republic of Germany')
  assert.equal(names('france')[0], 'French Fifth Republic')
  assert.equal(names('usa')[0], 'United States of America')
  assert.equal(names('ivory coast')[0], "Republic of Côte d'Ivoire")
})

test('a country also finds its earlier states', () => {
  assert.ok(names('france').includes('French Third Republic'))
  assert.ok(names('germany').includes('Weimar Republic'))
})

test('only the start of a word matches', () => {
  assert.ok(!names('uk').includes('Ryukyu Kingdom'))
  assert.deepEqual(names('zzz'), [])
  assert.deepEqual(names('  '), [])
})

test('an empire finds its members and says why', () => {
  const member = search('Delhi Sultanate').find(({ entry }) => entry.name === 'Lodi Dynasty')
  assert.equal(member?.hint, 'Part of Delhi Sultanate')
})

test('a name that returns after a long absence is listed twice', () => {
  const found = search('Kingdom of Serbia').filter(({ entry }) => entry.name === 'Kingdom of Serbia')
  assert.equal(found.length, 2)
})

test('every alias belongs to a name in the data', () => {
  const known = new Set(territories.map(({ name }) => name))
  assert.deepEqual(Object.keys(ALIASES).filter((name) => !known.has(name)), [])
})

test('every territory is found at a place inside its border', () => {
  const { locate } = atlas(topology)
  const { geometries } = topology.objects.territories
  const outside = geometries.filter((shape, index) => {
    const { geometry } = feature(topology, shape) as Feature<Polygon | MultiPolygon>
    return !contains(geometry, locate(index).place)
  })
  assert.deepEqual(outside, [])
})

test('a found state is shown even where the data gives its land to two states', () => {
  const swiss = search('Swiss Confederation')[0].entry
  const { locate, historyAt } = atlas(topology)
  const { place } = locate(swiss.territories[0])
  const holder = historyAt(place, swiss.name).find(({ from, to }) => from <= swiss.from && swiss.from <= to)
  assert.equal(holder?.name, 'Swiss Confederation')
})

test('an empire is one result, before its parts', () => {
  assert.equal(names('british empire')[0], 'British Empire')
  assert.equal(names('british empire').filter((name) => name === 'British Empire').length, 1)
  assert.equal(search('british empire').find(({ entry }) => entry.name === 'British Raj')?.hint, 'Part of British Empire')
})
