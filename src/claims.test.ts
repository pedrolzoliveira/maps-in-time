import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { CLAIMED_LANDS } from '../data/claims.ts'
import { DISPUTES } from '../data/disputes.ts'
import { claimLabels, claimsAt, claimsBy, decodeClaims, listNames } from './claims.ts'

const claims = decodeClaims(JSON.parse(readFileSync('public/data/claims.topo.json', 'utf8')))
const claimantsAt = (place: [number, number], year: number) =>
  claimsAt(claims, place, year).map(({ claimedBy }) => claimedBy).sort()

const PATAGONIA: [number, number] = [-69, -45]
const KANSAS: [number, number] = [-98, 38.5]
const OREGON: [number, number] = [-120, 44]
const NEVADA: [number, number] = [-117, 39.5]

test('shows who claimed a place, and when', () => {
  assert.deepEqual(claimantsAt(PATAGONIA, 1800), ['Spain'])
  assert.deepEqual(claimantsAt(PATAGONIA, 1860), ['Argentina', 'Chile'])
  assert.deepEqual(claimantsAt(KANSAS, 1800), ['Spain'])
  assert.deepEqual(claimantsAt(KANSAS, 1801), ['France'])
  assert.deepEqual(claimantsAt(KANSAS, 1810), ['the United States'])
  assert.deepEqual(claimantsAt(NEVADA, 1830), ['Mexico'])
  assert.deepEqual(claimantsAt(OREGON, 1818), ['Britain', 'Spain', 'the United States'])
  assert.deepEqual(claimantsAt(OREGON, 1850), ['the United States'])
})

test('a claim ends where and when the claimant holds the land', () => {
  assert.deepEqual(claimantsAt(PATAGONIA, 1885), [])
  assert.deepEqual(claimantsAt(KANSAS, 1846), [])
  // Buenos Aires and Mexico City were Spanish in 1800, not just claimed.
  assert.deepEqual(claimantsAt([-58.6, -34.7], 1800), [])
  assert.deepEqual(claimantsAt([-99.1, 19.4], 1800), [])
})

test('leaves out land beyond the claim', () => {
  assert.deepEqual(claimantsAt([-50, -10], 1800), [])
  assert.deepEqual(claimantsAt([-85, 38], 1800), [])
})

test('finds the claims of a state', () => {
  assert.deepEqual(claimsBy(claims, 'Spanish Empire', 1800).map(({ name }) => name), [
    'Patagonia and the Pampas', 'Louisiana', 'California and the Southwest', 'Oregon Country',
  ])
  assert.deepEqual(claimsBy(claims, 'British Empire', 1830).map(({ name }) => name), ['Oregon Country'])
  assert.deepEqual(claimsBy(claims, 'Portuguese Empire', 1800), [])
})

test('names a land once, with everyone who claimed it', () => {
  const names = claimLabels(claims, 1830).map(({ properties }) => properties.name)
  assert.ok(names.includes('Oregon Country\n(claimed by Britain and the United States)'), names.join())
  assert.equal(listNames(['A', 'B', 'C', 'A']), 'A, B and C')
})

test('every claim is on the map and links to what supports it', () => {
  for (const land of CLAIMED_LANDS) {
    assert.ok(land.onTheGround && land.sources.length, land.name)
    for (const { claimedBy, from, basis, sources } of land.claims) {
      assert.ok(claims.features.some(({ properties: p }) => p.name === land.name && p.claimedBy === claimedBy && p.from === from))
      assert.ok(basis && sources.length)
      for (const { url } of [...sources, ...land.sources]) assert.ok(url.startsWith('https://'))
    }
  }
  for (const { name, claims } of Object.values(DISPUTES)) {
    assert.ok(claims.length, name)
    for (const { by, basis, sources } of claims) assert.ok(by && basis && sources.every(({ url }) => url.startsWith('https://')))
  }
})
