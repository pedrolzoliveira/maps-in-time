import assert from 'node:assert/strict'
import { test } from 'node:test'
import { balance, crowdColor, wrap } from './gifpicture.ts'
import { LEVELS } from './heat.ts'

const short = (line: string) => line.length <= 13

test('wraps names between words', () => {
  assert.deepEqual(wrap('United States of America', short), ['United States', 'of America'])
  assert.deepEqual(wrap('Austria-Hungary', short), ['Austria-Hungary'])
})

test('makes the lines of the credits about equally long, without adding lines', () => {
  const lines = balance('one two three four five six', 22, (line) => line.length)
  assert.deepEqual(lines, ['one two three', 'four five six'])
  assert.deepEqual(balance('one two', 22, (line) => line.length), ['one two'])
})

test('colors the heat map from the first color to the last, and gets darker', () => {
  const colors = Array.from({ length: LEVELS }, (_, level) => crowdColor(level))
  assert.deepEqual([colors[0], colors.at(-1)], [[252, 236, 184], [22, 10, 54]])
  const light = colors.map(([red, green, blue]) => 0.3 * red + 0.59 * green + 0.11 * blue)
  assert.ok(light.every((value, i) => !i || value < light[i - 1]))
})
