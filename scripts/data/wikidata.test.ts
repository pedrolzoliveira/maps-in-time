import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Claim, type Item, linkedIds, toSuccession, yearOf } from './wikidata.ts'

const time = (time: string, precision = 11) => ({ snaktype: 'value', datavalue: { value: { time, precision } } })
const link = (id: string, more: Partial<Claim> = {}): Claim => ({
  rank: 'normal',
  mainsnak: { snaktype: 'value', datavalue: { value: { id } } },
  ...more,
})
const item = (id: string, claims: Item['claims'] = {}): Item => ({ id, labels: { en: { value: `State ${id}` } }, claims })

test('a year is read only when it is known', () => {
  assert.equal(yearOf(time('+1453-05-29T00:00:00Z')), 1453)
  assert.equal(yearOf(time('-0221-01-01T00:00:00Z', 9)), -221)
  assert.equal(yearOf(time('+1300-01-01T00:00:00Z', 7)), undefined)
  assert.equal(yearOf({ snaktype: 'novalue' }), undefined)
})

test('a link on one item counts for both', () => {
  const data = toSuccession([item('Q1', { P1366: [link('Q2', { qualifiers: { P585: [time('+1922-11-01T00:00:00Z')] } })] }), item('Q2')])
  assert.deepEqual(data.Q1.after, [['Q2', 'replaced', 1922]])
  assert.deepEqual(data.Q2.before, [['Q1', 'replaced', 1922]])
})

test('the strongest of several links is kept', () => {
  const data = toSuccession([item('Q1', { P156: [link('Q2')], P1366: [link('Q2')] }), item('Q2', { P155: [link('Q1')] })])
  assert.deepEqual(data.Q1.after, [['Q2', 'replaced']])
  assert.deepEqual(data.Q2.before, [['Q1', 'replaced']])
})

test('deprecated links, links to itself and links to unread items are left out', () => {
  const first = item('Q1', { P1366: [link('Q2', { rank: 'deprecated' }), link('Q1'), link('Q9')] })
  assert.deepEqual(linkedIds(first), ['Q1', 'Q9'])
  assert.deepEqual(toSuccession([first, item('Q2')]).Q1, { name: 'State Q1' })
})
