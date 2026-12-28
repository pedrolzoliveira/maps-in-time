import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gifDelays, gifYears } from './gifyears.ts'
import { FIRST_YEAR, LAST_YEAR } from './timeline.ts'

test('has every year of a short span, without a year 0', () => {
  assert.deepEqual(gifYears(-2, 3), [-2, -1, 1, 2, 3])
  assert.deepEqual(gifYears(1939, 1939), [1939])
  assert.equal(gifYears(1800, 2026).length, 227)
})

test('skips years of a long span, early ones the most', () => {
  const years = gifYears(FIRST_YEAR, LAST_YEAR)
  assert.ok(years.length <= 300)
  assert.equal(years[0], FIRST_YEAR)
  assert.equal(years.at(-1), LAST_YEAR)
  assert.ok(!years.includes(0))
  assert.ok(years.every((year, i) => !i || year > years[i - 1]))
  assert.ok(years[1] - years[0] > years.at(-2)! - years.at(-3)!)
})

test('never has too many pictures', () => {
  for (const from of [-3400, -1001, 1, 999, 1499, 1700])
    for (const to of [1500, 1799, 1801, 2023, 2026]) if (to > from) assert.ok(gifYears(from, to).length <= 300, `${from} to ${to}`)
})

test('gives a few pictures more time each, and the last one the most', () => {
  assert.deepEqual(gifDelays(3), [800, 800, 2500])
  assert.equal(gifDelays(227)[0], 100)
})
