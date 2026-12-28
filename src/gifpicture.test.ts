import assert from 'node:assert/strict'
import { test } from 'node:test'
import { balance, wrap } from './gifpicture.ts'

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
