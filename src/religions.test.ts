import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { RELIGIONS } from '../data/religions.ts'
import { describeReligion, GROUPS, groupsOf, type Religions, religionsIn, toSquares } from './religions.ts'
import { groupEmpires, type TerritoryTopology } from './territories.ts'

const religions: Religions = JSON.parse(readFileSync('public/data/religions.json', 'utf8'))
const topology: TerritoryTopology = JSON.parse(readFileSync('public/data/territories.topo.json', 'utf8'))
const territories = groupEmpires(topology).objects.territories.geometries.map(({ properties }) => properties)
const namesIn = (name: string, wiki: string | undefined, year: number) =>
  religionsIn(religions, { name, from: year, to: year, ...(wiki && { wiki }) }, year)?.items.map((item) => item.name) ?? []

test('a religion shows only from when it began', () => {
  assert.ok(!namesIn('Holy Roman Empire', 'Holy Roman Empire', 1400).includes('Lutheranism'))
  assert.ok(namesIn('Holy Roman Empire', 'Holy Roman Empire', 1600).includes('Lutheranism'))
})

test('percentages of today are not used for the distant past', () => {
  assert.ok(religionsIn(religions, { name: 'Republic of India', from: 1947, to: 2026, wiki: 'India' }, 2026)!.items[0].percent! > 70)
  assert.deepEqual(namesIn('United States of America', 'United States', 1900), ['Catholicism', 'Protestantism'])
})

test('every religion in the data has a color', () => {
  const known = new Map(RELIGIONS.map(({ name, group }) => [name, group]))
  for (const { items } of Object.values(religions.lists))
    for (const { name } of items) assert.ok(GROUPS.some(({ group }) => group === known.get(name)), name)
})

test('minorities stay off the map but are described', () => {
  const beliefs = { items: [{ name: 'Sunni Islam' }, { name: 'Judaism', minor: true }, { name: 'Hinduism', percent: 2 }, { name: 'Christianity', percent: 0.3 }] }
  assert.deepEqual(groupsOf({ items: beliefs.items.slice(0, 2) }), [{ group: 'muslim' }])
  assert.deepEqual(groupsOf({ items: [{ name: 'Islam', percent: 80 }, { name: 'Sunni Islam', percent: 10 }, { name: 'Judaism', percent: 2 }] }), [{ group: 'muslim', percent: 90 }])
  assert.deepEqual(beliefs.items.map(describeReligion), ['Sunni Islam', 'Judaism (minority)', 'Hinduism 2%', 'Christianity under 1%'])
})

test('squares follow the percentages, or are equal without them', () => {
  const count = (squares: string[][], group: string) => squares.flat().filter((other) => other === group).length
  const known = toSquares([{ group: 'christian', percent: 60 }, { group: 'muslim', percent: 20 }])
  assert.deepEqual([count(known, 'christian'), count(known, 'muslim')], [19, 6])
  for (const groups of [['christian', 'muslim'], ['christian', 'muslim', 'hindu'], ['christian', 'muslim', 'hindu', 'jewish'], ['christian', 'muslim', 'hindu', 'jewish', 'none']] as const) {
    const equal = toSquares(groups.map((group) => ({ group })))
    assert.equal(new Set(groups.map((group) => count(equal, group))).size, 1)
  }
  assert.deepEqual(toSquares([]), [])
})

test('countries of today have shares, so no small religion looks as large as the main one', () => {
  const france = religionsIn(religions, { name: 'French Fifth Republic', from: 1958, to: 2026, wiki: 'French_Fifth_Republic' }, 2026)!
  assert.equal(france.year, 2025)
  assert.deepEqual(groupsOf(france).map(({ group }) => group), ['christian', 'muslim', 'none'])
})

test('a state is not shown as without religion because its policy was atheism', () => {
  for (const name of Object.keys(religions.lists)) {
    const { items } = religions.lists[name]
    if (items.length !== 1 || items[0].name !== 'State atheism') continue
    const used = territories.filter(({ wiki }) => wiki?.replaceAll('_', ' ') === name)
    for (const state of used) assert.ok(groupsOf(religionsIn(religions, state, state.to)).some(({ group }) => group !== 'none'), state.name)
  }
})
