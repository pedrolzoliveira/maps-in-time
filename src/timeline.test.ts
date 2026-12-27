import assert from 'node:assert/strict'
import { test } from 'node:test'
import { changeIndex, changeYears, formatAddress, formatYear, LAST_YEAR, parseAddress, parseYear } from './timeline.ts'

test('a change happens when a range starts and the year after it ends', () => {
  assert.deepEqual(changeYears([{ from: 1800, to: 1805 }, { from: 1806, to: LAST_YEAR }]), [1800, 1806])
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
  assert.deepEqual(['9999', '5000 BCE'].map(parseYear), [LAST_YEAR, -3400])
})

test('every formatted year can be read back', () => {
  for (const year of [-3400, -1, 1, 999, 1000, LAST_YEAR]) assert.equal(parseYear(formatYear(year)), year)
})

test('an address keeps the year and the selected place or state', () => {
  for (const address of [{ year: -500, place: [13.4, 52.5] as [number, number] }, { year: 1800, state: 'Qing Dynasty' }])
    assert.deepEqual(parseAddress(formatAddress(address)), address)
  assert.deepEqual(parseAddress(formatAddress({ year: 1800 })), { year: 1800, place: undefined })
  assert.deepEqual(parseAddress('1800:'), { year: 1800, state: undefined })
  for (const bad of ['1800@', '1800@1', '1800@500,2', '1800@a,b', '1800@1,2,3']) assert.equal(parseAddress(bad).place, undefined)
})

test('an address keeps how a state is followed', () => {
  assert.equal(formatAddress({ year: 1300, state: 'Mongol Empire', view: 'tree' }), '1300:Mongol Empire/tree')
  assert.deepEqual(parseAddress('1300:Mongol Empire/tree'), { year: 1300, state: 'Mongol Empire', view: 'tree' })
  assert.equal(parseAddress('1300:Mongol Empire/succession').view, 'succession')
  const name = 'Abbasid Caliphate/Buyid Dynasty'
  assert.deepEqual(parseAddress(`950:${name}`), { year: 950, state: name })
  assert.deepEqual(parseAddress(`950:${name}/map`), { year: 950, state: name, view: 'map' })
})

test('an address keeps the war that is shown', () => {
  for (const war of ['World War II', 'Gaza War (2008–2009)', '2006 Lebanon War'])
    assert.deepEqual(parseAddress(formatAddress({ year: -30, war })), { year: -30, war })
})
