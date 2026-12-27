import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LAST_YEAR } from '../../src/timeline.ts'
import { type Item, toWars, whenOf, type When } from './warlist.ts'

const item = (id: string, start?: When, end?: When, parts: string[] = []): [string, Item] => [
  id,
  {
    id, title: id, fame: 1, parts: new Set(parts), countries: ['Q30', 'Q5'], names: [],
    dates: [...(start ? [{ property: 'start' as const, when: start }] : []), ...(end ? [{ property: 'end' as const, when: end }] : [])],
  },
]

test('old dates are given as in history books', () => {
  // The query service turns the Battle of Hastings, on 14 October 1066, into a Gregorian date.
  assert.deepEqual(whenOf('1066-10-20T00:00:00Z', 11, true), [1066, 10, 14])
  assert.deepEqual(whenOf('1415-11-03T00:00:00Z', 11, true), [1415, 10, 25])
  assert.deepEqual(whenOf('1815-06-18T00:00:00Z', 11, false), [1815, 6, 18])
  assert.deepEqual(whenOf('-0201-10-01T00:00:00Z', 10, true), [-202, 10])
  assert.deepEqual(whenOf('0000-01-01T00:00:00Z', 9, true), [-1])
})

test('a war has the battles of its campaigns, once each and only those that fit its years', () => {
  const items = new Map([
    item('War', [1900], [1902], ['Campaign', 'Battle', 'Wrong']),
    item('Campaign', [1901], [1901], ['Battle', 'War']),
    item('Battle', [1901, 5, 2]),
    item('Wrong', [1950]),
  ])
  const { wars, events } = toWars(items, new Set(['War']), new Set(['Q30']))
  assert.deepEqual(wars, [{ id: 'War', title: 'War', start: [1900], end: [1902], fame: 1, countries: ['Q30'] }])
  assert.deepEqual(events.wars.War.map((index) => events.events[index].title), ['Campaign', 'Battle'])
})

test('a war without dates takes them from its battles, and one without either is left out', () => {
  const items = new Map([item('War', undefined, undefined, ['A', 'B']), item('A', [1900]), item('B', [1905]), item('Unknown')])
  const { wars } = toWars(items, new Set(['War', 'Unknown']), new Set())
  assert.deepEqual(wars.map(({ id, start, end }) => [id, start, end]), [['War', [1900], [1905]]])
})

test('the state of the time stands for a country of today', () => {
  const [id, egypt] = item('War', [1967])
  const { wars } = toWars(new Map([[id, { ...egypt, countries: ['Q79'] }]]), new Set(['War']), new Set(['Q170468', 'Q79']))
  assert.deepEqual(wars[0].countries, ['Q170468', 'Q79'])
})

test('a war with no end goes on if it had a recent battle', () => {
  const items = new Map([item('War', [2020], undefined, ['A']), item('A', [LAST_YEAR]), item('Old', [1700])])
  const { wars } = toWars(items, new Set(['War', 'Old']), new Set())
  assert.deepEqual(wars.map(({ ongoing }) => ongoing), [true, undefined])
})
