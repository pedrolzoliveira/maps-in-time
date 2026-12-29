import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { deflateSync } from 'node:zlib'
import { circleAround, COLUMNS, countAround, fromByte, ROWS, toByte, unpack } from './around.ts'
import { ESTIMATES } from './estimates.ts'

const near = (value: number, expected: number, part: number) => assert.ok(Math.abs(value / expected - 1) < part, `${value}, not ${expected}`)

test('a byte keeps the size of a number', () => {
  assert.equal(fromByte(toByte(0)), 0)
  for (const people of [1, 50, 12_345, 30_000_000]) near(fromByte(toByte(people)), people, 0.04)
})

test('counts only the people inside the circle, also past the 180° line', () => {
  const cells = new Uint8Array(COLUMNS * ROWS)
  const put = (lng: number, lat: number, people: number) =>
    (cells[Math.floor((90 - lat) * 2) * COLUMNS + Math.floor((lng + 180) * 2)] = toByte(people))
  put(179.75, 0.25, 1000)
  put(-179.75, 0.25, 1000)
  put(170.25, 0.25, 1000)
  near(countAround(cells, [179.9, 0.2], 250), 2000, 0.05)
  near(countAround(cells, [-179.9, 0.2], 2000), 3000, 0.05)
  assert.equal(countAround(cells, [0, 0], 1000), 0)
})

test('every point of the circle is as far from the place', () => {
  const ring = circleAround([179, 60], 500)
  assert.deepEqual(ring[0].map(Math.round), ring.at(-1)!.map(Math.round))
  near(ring[0][1] - 60, 4.5, 0.01)
  assert.ok(ring.some(([lng]) => lng > 180))
})

for (const { name, folder } of Object.values(ESTIMATES))
  test(`the counts of each year of ${name} add up to the world`, async () => {
    const years: number[] = JSON.parse(readFileSync(`public/data/${folder}heat.json`, 'utf8'))
    assert.equal(readdirSync(`public/data/${folder}people`).length, years.length)
    const population = JSON.parse(readFileSync(`public/data/${folder}population.json`, 'utf8'))
    for (const year of [-3000, 1800, years.at(-1)!]) {
      const cells = await unpack(readFileSync(`public/data/${folder}people/${year}.bin`))
      assert.equal(cells.length, COLUMNS * ROWS)
      near(cells.reduce((sum, byte) => sum + fromByte(byte), 0), population.world[population.years.indexOf(year)], 0.01)
    }
  })

test('unpacks what was packed', async () => {
  assert.deepEqual(await unpack(deflateSync(Uint8Array.of(1, 2))), Uint8Array.of(1, 2))
})
