import assert from 'node:assert/strict'
import { test } from 'node:test'
import { changeIndex, changeYears, formatYear, parseYear } from './timeline.ts'

test('a change happens when a range starts and the year after it ends', () => {
  assert.deepEqual(changeYears([{ from: 1800, to: 1805 }, { from: 1806, to: 2024 }]), [1800, 1806])
})

test('there is no year 0', () => {
  assert.deepEqual(changeYears([{ from: -10, to: -1 }]), [-10, 1])
  assert.equal(parseYear('0'), undefined)
})

test('finds the borders in force in a year', () => {
  const years = [-500, 1, 1800]
  assert.deepEqual([-600, -500, 1799, 1800, 2024].map((year) => changeIndex(years, year)), [0, 0, 1, 2, 2])
})

test('reads the years people type', () => {
  assert.deepEqual(['1800', ' 500 BCE ', '44bc', '-500', '79 AD'].map(parseYear), [1800, -500, -44, -500, 79])
  assert.deepEqual(['', 'soon', '18000'].map(parseYear), [undefined, undefined, undefined])
  assert.deepEqual(['9999', '5000 BCE'].map(parseYear), [2024, -3400])
})

test('every formatted year can be read back', () => {
  for (const year of [-3400, -1, 1, 999, 1000, 2024]) assert.equal(parseYear(formatYear(year)), year)
})
