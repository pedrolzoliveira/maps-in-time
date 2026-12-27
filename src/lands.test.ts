import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { claimsAt, decodeClaims } from './claims.ts'
import { decodeOccupied, groupOccupied, occupationAt, type OccupiedTopology } from './control.ts'
import { type Disputes, disputeAt } from './disputes.ts'
import { boxOf, claimedLands, disputedLands, occupiedLands, placeIn } from './lands.ts'
import type { TerritoryTopology } from './territories.ts'
import { LAST_YEAR } from './timeline.ts'

const read = <T>(file: string): T => JSON.parse(readFileSync(`public/data/${file}`, 'utf8'))
const disputes = read<Disputes>('disputes.geo.json')
const territories = read<TerritoryTopology>('territories.topo.json').objects.territories.geometries.map(({ properties }) => properties)
const occupied = groupOccupied(decodeOccupied(read<OccupiedTopology>('occupied.topo.json')), territories)
const claims = decodeClaims(read('claims.topo.json'))
const YEARS = Array.from({ length: LAST_YEAR - 1899 + 1 }, (_, i) => 1899 + i)

test('lists each occupied land once, with everyone who occupied it', () => {
  const lands = occupiedLands(occupied, 1942)
  assert.equal(new Set(lands.map(({ name }) => name)).size, lands.length)
  const detailOf = (name: string) => lands.find((land) => land.name === name)?.detail
  assert.match(detailOf('Yugoslavia')!, /^Occupied by Germany, .*and /)
  assert.equal(detailOf('Austria'), 'Annexed by Germany')
  assert.equal(detailOf('Iceland'), 'Occupied by the United States')
})

test('lists only what the chosen year has', () => {
  assert.deepEqual(occupiedLands(occupied, 1800), [])
  assert.deepEqual(disputedLands(disputes, 1946), [])
  assert.deepEqual(disputedLands(disputes, 1950).map(({ name }) => name), ['Kashmir', 'Taiwan'])
  assert.equal(disputedLands(disputes, LAST_YEAR).length, 7)
})

test('picking a land leads to a place in it, whatever the year', () => {
  for (const year of YEARS) {
    for (const land of occupiedLands(occupied, year)) assert.equal(occupationAt(occupied, placeIn(land), year)?.name, land.name, `${land.name} in ${year}`)
    for (const land of disputedLands(disputes, year)) assert.equal(disputeAt(disputes, placeIn(land), year)?.name, land.name, `${land.name} in ${year}`)
  }
})

test('the box holds every shape of a land', () => {
  const [west, south, east, north] = boxOf(occupiedLands(occupied, 1942).find(({ name }) => name === 'Yugoslavia')!)
  assert.ok(west < 15 && south < 42 && east > 21 && north > 45)
  assert.ok(west > 10 && east < 26)
})

test('lists each claimed land once, with everyone who claimed it', () => {
  assert.deepEqual(claimedLands(claims, 1830).map(({ name, detail }) => [name, detail]), [
    ['California and the Southwest', 'Claimed by Mexico'],
    ['Louisiana', 'Claimed by the United States'],
    ['Oregon Country', 'Claimed by Britain and the United States'],
    ['Patagonia and the Pampas', 'Claimed by Argentina'],
  ])
  assert.deepEqual(claimedLands(claims, 1900), [])
})

test('picking a claimed land leads to a place with its claims, whatever the year', () => {
  for (let year = 1763; year <= 1890; year++)
    for (const land of claimedLands(claims, year))
      assert.ok(claimsAt(claims, placeIn(land), year).some(({ name }) => name === land.name), `${land.name} in ${year}`)
})
