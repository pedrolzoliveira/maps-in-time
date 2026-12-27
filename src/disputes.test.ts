import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { type Disputes, disputeAt } from './disputes.ts'
import { LAST_YEAR } from './timeline.ts'

const disputes: Disputes = JSON.parse(readFileSync('public/data/disputes.geo.json', 'utf8'))
const nameAt = (place: [number, number], year: number) => disputeAt(disputes, place, year)?.name

test('covers well-known places in each dispute', () => {
  const places: Record<string, [number, number][]> = {
    Crimea: [[34.1, 45]],
    Kashmir: [[74.8, 34.1], [74.3, 35.9], [79.3, 35.2]],
    'West Bank': [[35.2, 31.9], [35.1, 31.5]],
    'Gaza Strip': [[34.45, 31.5], [34.3, 31.33]],
    'Golan Heights': [[35.78, 33]],
    'Western Sahara': [[-13, 27.1], [-13, 24]],
    Taiwan: [[121.5, 25], [120.4, 23.1]],
  }
  for (const [name, points] of Object.entries(places)) for (const place of points) assert.equal(nameAt(place, LAST_YEAR), name)
})

test('leaves the neighbours out', () => {
  for (const place of [[30.5, 50.4], [77.2, 28.6], [34.8, 32.1], [36.3, 33.5], [-8, 31.6]] as [number, number][])
    assert.equal(nameAt(place, LAST_YEAR), undefined)
})

test('a dispute only shows in its own years', () => {
  assert.equal(nameAt([34.1, 45], 2013), undefined)
  assert.equal(nameAt([34.1, 45], 2014), 'Crimea')
})

test('every dispute says who holds it, who claims it, and where that comes from', () => {
  assert.equal(disputes.features.length, 7)
  for (const { properties } of disputes.features) {
    assert.ok(properties.heldBy && properties.claimedBy && properties.note)
    assert.ok(properties.sources.length && properties.sources.every(({ url }) => url.startsWith('https://')))
  }
})
