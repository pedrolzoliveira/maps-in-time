import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { AT_WAR } from '../data/wars.ts'
import type { State } from './empires.ts'
import type { War, WarEvent, WarEvents } from '../scripts/data/warlist.ts'
import { createSides, createWarSearch, eventsIn, eventsOf, formatDates, formatEventDates, yearsOf } from './wars.ts'

const read = <T>(file: string): T => JSON.parse(readFileSync(`public/data/${file}`, 'utf8'))
const wars = read<War[]>('wars.json')
const events = read<WarEvents>('war-events.json')
const find = createWarSearch(wars)
const war = (title: string) => wars.find((war) => war.title === title)!

test('finds wars by name and by other names', () => {
  for (const query of ['ww2', 'WWII', 'second world war', 'World War 2']) assert.equal(find(query)[0].war.title, 'World War II', query)
  assert.equal(find('falklands')[0].war.title, 'Falklands War')
  assert.deepEqual(find('world war').slice(0, 2).map(({ war }) => war.title).sort(), ['World War I', 'World War II'])
  assert.deepEqual(find(' '), [])
})

test('World War II runs from 1939 to 1945, with a year on each side', () => {
  assert.deepEqual(yearsOf(war('World War II')), [1938, 1939, 1940, 1941, 1942, 1943, 1944, 1945, 1946])
  const titles = eventsIn(eventsOf(events, war('World War II')), 1942).map(({ title }) => title)
  assert.ok(titles.includes('Battle of Stalingrad') && titles.includes('Battle of Midway'))
})

test('the states listed by hand are on the map during the war', () => {
  const { objects } = read<{ objects: { territories: { geometries: { properties: State }[] } } }>('territories.topo.json')
  const territories = objects.territories.geometries.map(({ properties }) => properties)
  for (const [id, { from }] of Object.entries(AT_WAR)) {
    const { start, end } = wars.find((war) => war.id === id)!
    for (const [year, names] of Object.entries(from))
      for (const name of names)
        assert.ok(territories.some((row) => row.name === name && row.to >= Number(year) && row.from <= end![0]), `${name} from ${year}`)
    assert.ok(Object.keys(from).every((year) => start[0] <= Number(year) && Number(year) <= end![0]))
  }
  const sides = createSides(war('World War II'), [], territories)
  assert.ok(!sides(1940).includes('United States of America') && sides(1941).includes('United States of America'))
  assert.ok(!sides(1942).includes('Francoist Spain'))
})

test('no war has a year 0', () => {
  assert.ok(wars.every((war) => !yearsOf(war).includes(0) && yearsOf(war).length > 1))
})

test('writes dates without repeating what they share', () => {
  assert.equal(formatDates({ start: [1939, 9, 1], end: [1945, 9, 2] }), '1 September 1939 – 2 September 1945')
  assert.equal(formatDates({ start: [1982, 4, 2], end: [1982, 6, 14] }), '2 April – 14 June 1982')
  assert.equal(formatDates({ start: [1942, 6, 4], end: [1942, 6, 7] }), '4 – 7 June 1942')
  assert.equal(formatDates({ start: [-218], end: [-201] }), '218 BCE – 201 BCE')
  assert.equal(formatDates({ start: [2023, 4], ongoing: true }), 'Since April 2023')
  assert.equal(formatEventDates(event('Midway', [1942, 6, 4], 1, { end: [1942, 6, 7] }), 1942), '4 – 7 June')
  assert.equal(formatEventDates(event('Stalingrad', [1942, 7, 17], 1, { end: [1943, 2, 2] }), 1942), '1942 – 1943')
  assert.equal(formatEventDates(event('Zama', [-202], 1), -202), '')
})

const event = (title: string, start: WarEvent['start'], fame: number, more: Partial<WarEvent> = {}): WarEvent => ({ title, start, fame, ...more })

test('the best known events come in order of date, before those that began earlier', () => {
  const list = [event('Old', [1900], 99, { end: [1902] }), event('Late', [1901, 9], 5), event('Early', [1901, 2], 4), event('Minor', [1901, 1], 1)]
  assert.deepEqual(eventsIn(list, 1901).map(({ title }) => title), ['Minor', 'Early', 'Late', 'Old'])
  assert.deepEqual(eventsIn(list, 1901, 2).map(({ title }) => title), ['Early', 'Late'])
})

test('a state takes part from its first battle to its last', () => {
  const sides = createSides(
    { id: 'W', title: 'W', start: [1900], end: [1910], fame: 1, countries: ['A', 'B'] },
    [event('1', [1902], 1, { countries: ['A'] }), event('2', [1904], 1, { countries: ['A'] })],
    ['A', 'B'].map((id) => ({ name: `State ${id}`, from: 1800, to: 1950, wikidata: id })),
  )
  assert.deepEqual([1901, 1903, 1905].map(sides), [['State B'], ['State A', 'State B'], ['State B']])
})
