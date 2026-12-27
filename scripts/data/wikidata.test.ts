import assert from 'node:assert/strict'
import { test } from 'node:test'
import { toSuccession, withoutNoise, yearOf } from './wikidata.ts'

const states = new Map(['Q1', 'Q2'].map((id) => [id, { name: `State ${id}` }]))

test('a year before the common era is one off in the query service', () => {
  assert.equal(yearOf('1453-05-29T00:00:00Z'), 1453)
  assert.equal(yearOf('-0220-01-01T00:00:00Z'), -221)
  assert.equal(yearOf('0000-01-01T00:00:00Z'), -1)
  assert.equal(yearOf(undefined), undefined)
})

test('a link on one state counts for both', () => {
  const data = toSuccession(states, [{ item: 'Q1', property: 'P1366', other: 'Q2', year: 1922 }])
  assert.deepEqual(data.Q1.after, [['Q2', 'replaced', 1922]])
  assert.deepEqual(data.Q2.before, [['Q1', 'replaced', 1922]])
})

test('the strongest of several links is kept, with a year if there is one', () => {
  const data = toSuccession(states, [
    { item: 'Q1', property: 'P156', other: 'Q2', year: 1900 },
    { item: 'Q1', property: 'P1366', other: 'Q2' },
    { item: 'Q2', property: 'P1365', other: 'Q1', year: 1922 },
  ])
  assert.deepEqual(data.Q1, { name: 'State Q1', after: [['Q2', 'replaced', 1922]] })
})

test('links to itself and to unnamed items are left out', () => {
  const links = ['Q1', 'Q9'].map((other) => ({ item: 'Q1', property: 'P1366', other }))
  assert.deepEqual(toSuccession(states, links), {})
})

test('off the map, only dated states that clearly succeeded another one stay', () => {
  const data = toSuccession(
    new Map([['Q1', { name: 'On the map' }], ['Q2', { name: 'Culture' }], ['Q3', { name: 'County', from: 1900 }], ['Q4', { name: 'State', to: 1900 }]]),
    [
      { item: 'Q1', property: 'P1366', other: 'Q2' },
      { item: 'Q1', property: 'P156', other: 'Q3' },
      { item: 'Q1', property: 'P1366', other: 'Q4' },
    ],
  )
  const clean = withoutNoise(data, new Set(['Q1']))
  assert.deepEqual(clean.Q1.after, [['Q4', 'replaced']])
  assert.deepEqual(Object.keys(clean), ['Q1', 'Q4'])
})
