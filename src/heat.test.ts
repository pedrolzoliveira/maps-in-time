import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { inflateSync } from 'node:zlib'
import { encodePng } from '../scripts/data/png.ts'
import { closestYear, colorOf, LEAST, LEVELS, MOST, strengthOf } from './heat.ts'

const years: number[] = JSON.parse(readFileSync('public/data/heat.json', 'utf8'))

test('strength grows by the same amount each time the density is multiplied', () => {
  assert.equal(strengthOf(LEAST), 0)
  assert.equal(strengthOf(MOST), 1)
  assert.ok(Math.abs(strengthOf(100) - strengthOf(10) - (strengthOf(10) - strengthOf(1))) < 1e-9)
})

test('colors get darker with every level', () => {
  const sums = Array.from({ length: LEVELS }, (_, level) => colorOf(level).reduce((a, b) => a + b))
  for (let i = 1; i < sums.length; i++) assert.ok(sums[i] < sums[i - 1])
})

test('a year without a picture uses the closest one', () => {
  assert.equal(closestYear([-1000, 0, 100], -400), 0)
  assert.equal(closestYear([1800, 1810], 1804), 1800)
  assert.equal(closestYear(years, 2026), Math.max(...years))
})

test('every year has a picture and every picture a year', () => {
  const pictures = readdirSync('public/data/heat').map((file) => Number(file.replace('.png', '')))
  assert.deepEqual(pictures.sort((a, b) => a - b), [...years].sort((a, b) => a - b))
})

test('the pictures have the colors of the key', () => {
  const colors = Array.from({ length: LEVELS }, (_, level) => colorOf(level)).flat()
  for (const year of years) {
    const png = readFileSync(`public/data/heat/${year}.png`)
    const at = png.indexOf('PLTE') + 4
    // The first color is for land with almost nobody.
    assert.deepEqual([...png.subarray(at + 3, at + png.readUInt32BE(at - 8))], colors, `${year}`)
  }
})

test('writes a picture with a palette', () => {
  const png = encodePng(Uint8Array.of(0, 1, 2, 1), 2, [[0, 0, 0], [1, 2, 3], [4, 5, 6]])
  assert.equal(png.readUInt32BE(16), 2)
  assert.equal(png.readUInt32BE(20), 2)
  const at = png.indexOf('IDAT')
  assert.deepEqual([...inflateSync(png.subarray(at + 4, at + 4 + png.readUInt32BE(at - 4)))], [0, 0, 1, 0, 2, 1])
})
