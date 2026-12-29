import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { inflateSync } from 'node:zlib'
import { encodePng } from '../scripts/data/png.ts'
import { ESTIMATES } from './estimates.ts'
import { closestYear, colorsOf, densityOf, formatDensity, formatScale, LEAST, LEVELS, MOST, parseScale, strengthOf, ticksOf, USUAL_SCALE } from './heat.ts'

const yearsOf = (folder: string): number[] => JSON.parse(readFileSync(`public/data/${folder}heat.json`, 'utf8'))
const years = yearsOf('')

test('strength grows by the same amount each time the density is multiplied', () => {
  assert.equal(strengthOf(LEAST), 0)
  assert.equal(strengthOf(MOST), 1)
  assert.ok(Math.abs(strengthOf(100) - strengthOf(10) - (strengthOf(10) - strengthOf(1))) < 1e-9)
})

/** How bright a color looks. Blue adds much less than green. */
const brightness = (color: number[]) => {
  const [red, green, blue] = color.map((value) => (value <= 10 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

test('colors get darker with every level', () => {
  for (const scale of [USUAL_SCALE, { from: 0, to: LEVELS }, { from: 5, to: 15 }]) {
    const shades = colorsOf(scale).map(brightness)
    assert.equal(shades.length, scale.to - scale.from)
    for (let i = 1; i < shades.length; i++) assert.ok(shades[i] < shades[i - 1])
  }
})

test('every scale has the same first and last color', () => {
  const [usual, other] = [USUAL_SCALE, { from: 3, to: 21 }].map(colorsOf)
  assert.deepEqual([other[0], other.at(-1)], [usual[0], usual.at(-1)])
})

test('the usual scale goes from 0.3 to 19,000 people per km²', () => {
  assert.ok(Math.abs(densityOf(USUAL_SCALE.from) - 0.3) < 1e-9)
  assert.equal(formatDensity(densityOf(USUAL_SCALE.to)), '19,000')
  assert.deepEqual(ticksOf(USUAL_SCALE), [1, 10, 100, 1000, 10000])
  assert.deepEqual(ticksOf({ from: 0, to: LEVELS }), [0.01, 0.1, 1, 10, 100, 1000, 10000])
  assert.deepEqual(ticksOf({ from: 20, to: 40 }), [0.3, 1, 3, 10, 30])
})

test('a scale in the address comes back the same', () => {
  assert.equal(formatScale(USUAL_SCALE), '0.3-19000')
  for (let from = 0; from <= LEVELS - 10; from++)
    for (let to = from + 10; to <= LEVELS; to++) assert.deepEqual(parseScale(formatScale({ from, to })), { from, to })
})

test('ignores a scale that makes no sense', () => {
  for (const text of ['', '5', 'a-b', '100-1', '1-2', '1-10-100']) assert.equal(parseScale(text), undefined, text)
  assert.deepEqual(parseScale('0-99999'), { from: 0, to: LEVELS })
})

test('a year without a picture uses the closest one', () => {
  assert.equal(closestYear([-1000, 0, 100], -400), 0)
  assert.equal(closestYear([1800, 1810], 1804), 1800)
  assert.equal(closestYear(years, 2026), Math.max(...years))
})

for (const { name, folder } of Object.values(ESTIMATES)) {
  test(`every year of ${name} has a picture and every picture a year`, () => {
    const pictures = readdirSync(`public/data/${folder}heat`).map((file) => Number(file.replace('.png', '')))
    assert.deepEqual(pictures.sort((a, b) => a - b), yearsOf(folder).sort((a, b) => a - b))
  })

  test(`the pictures of ${name} are as bright as their levels`, () => {
    const grays = Array.from({ length: LEVELS + 1 }, (_, level) => [level, level, level]).flat()
    for (const year of yearsOf(folder)) {
      const png = readFileSync(`public/data/${folder}heat/${year}.png`)
      const at = png.indexOf('PLTE') + 4
      assert.deepEqual([...png.subarray(at, at + png.readUInt32BE(at - 8))], grays, `${year}`)
    }
  })
}

test('writes a picture with a palette', () => {
  const png = encodePng(Uint8Array.of(0, 1, 2, 1), 2, [[0, 0, 0], [1, 2, 3], [4, 5, 6]])
  assert.equal(png.readUInt32BE(16), 2)
  assert.equal(png.readUInt32BE(20), 2)
  const at = png.indexOf('IDAT')
  assert.deepEqual([...inflateSync(png.subarray(at + 4, at + 4 + png.readUInt32BE(at - 4)))], [0, 0, 1, 0, 2, 1])
})
