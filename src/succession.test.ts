import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { SuccessionData } from '../scripts/data/wikidata.ts'
import { toEntries } from './search.ts'
import { createSuccession, describeSuccession } from './succession.ts'

const territories = [
  { name: 'Old', from: 100, to: 200, wikidata: 'Q1' },
  { name: 'Kingdom', from: 201, to: 300, wikidata: 'Q2' },
  { name: 'Kingdom', from: 301, to: 400, wikidata: 'Q3' },
  { name: 'Twin', from: 401, to: 500, wikidata: 'Q4' },
  { name: 'Late Twin', from: 900, to: 950, wikidata: 'Q4' },
]
const data: SuccessionData = {
  Q1: { name: 'Old', after: [['Q2', 'replaced', 201]] },
  Q2: { name: 'First', before: [['Q1', 'replaced', 201]], after: [['Q3', 'followed']] },
  Q3: { name: 'Second', before: [['Q2', 'followed']], after: [['Q4', 'replaced'], ['Q9', 'followed']] },
  Q4: { name: 'Twin', before: [['Q3', 'replaced']] },
  Q9: { name: 'Elsewhere', from: 400, before: [['Q3', 'followed']] },
}
const entries = toEntries(territories)
const { stateOf, branches } = createSuccession(territories, entries, data, ({ name }) => name.length)
const names = (name: string, side: 'before' | 'after') =>
  branches(stateOf(entries.find((entry) => entry.name === name)!), side).map(({ state }) => state.name)

test('regimes of one state count as that state', () => {
  assert.deepEqual(names('Kingdom', 'before'), ['Old'])
  assert.deepEqual(names('Old', 'after'), ['Kingdom'])
})

test('of two states with one id, the closest in time is linked, and states on the map come first', () => {
  assert.deepEqual(names('Kingdom', 'after'), ['Twin', 'Elsewhere'])
})

test('a state that is not on the map has no entry but keeps its links', () => {
  const [, elsewhere] = branches(stateOf(entries.find(({ name }) => name === 'Kingdom')!), 'after')
  assert.equal(elsewhere.state.entry, undefined)
  assert.deepEqual(branches(elsewhere.state, 'before').map(({ state }) => state.name), ['Kingdom'])
})

test('a state that ended before another began did not come from it', () => {
  assert.deepEqual(names('Late Twin', 'before'), ['Kingdom'])
  const odd = createSuccession(territories, entries, { Q3: { name: '', after: [['Q1', 'followed']] } }, () => 0)
  assert.deepEqual(odd.branches(odd.stateOf(entries.find(({ name }) => name === 'Kingdom')!), 'after'), [])
})

test('a state without links has no branches', () => {
  assert.deepEqual(names('Old', 'before'), [])
})

test('a link says how strong the claim is, and when', () => {
  assert.equal(describeSuccession(['Q1', 'replaced', 1922], 'after'), 'Replaced it in 1922')
  assert.equal(describeSuccession(['Q1', 'followed'], 'before'), 'Came just before it')
})
