import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { atlas, groupEmpires } from './territories.ts'

const { at, partsOf, historyOf, historyAt, landsOf } = atlas(groupEmpires(JSON.parse(readFileSync('public/data/territories.topo.json', 'utf8'))))
const names = (year: number) => new Set(at(year).borders.features.map((f) => f.properties.name))

test('shows the territories of the chosen year only', () => {
  assert.ok(names(1889).has('Empire of Brazil'))
  assert.ok(!names(1890).has('Empire of Brazil'))
  assert.ok(names(1890).has('Brazilian Republic'))
})

test('every territory has one label with usable coordinates', () => {
  for (const year of [-3400, 1, 1800, 2024, 2026]) {
    const { borders, labels } = at(year)
    assert.ok(borders.features.length > 0)
    assert.equal(labels.features.length, borders.features.length)
    for (const { geometry } of labels.features) assert.ok(geometry.coordinates.every(Number.isFinite))
  }
})

test('large neighbours have different colors', () => {
  const colorIn = (year: number, name: string) =>
    at(year).borders.features.find((f) => f.properties.name === name)!.properties.color
  assert.notEqual(colorIn(1800, 'Russian Empire'), colorIn(1800, 'Qing Dynasty'))
  assert.notEqual(colorIn(1, 'Roman Empire'), colorIn(1, 'Parthian Empire'))
})

test('an empire is one state with parts', () => {
  const parts = partsOf('British Empire', 1920).map(({ name, unnamed }) => (unnamed ? 'unnamed' : name))
  for (const name of ['British Raj', 'United Kingdom', 'Commonwealth of Australia', 'British Africa']) {
    assert.ok(parts.includes(name), name)
  }
  assert.ok(parts.includes('unnamed'))
  assert.ok(!names(1945).has('British Colonial Empire'))
  assert.equal(at(1945).empires.features.filter((f) => f.properties.whole === 'British Empire').length, 1)
  assert.deepEqual(historyOf('British Empire').map(({ from, to }) => [from, to]), [[1706, 1997]])
})

test('a state leaves its empire in the right year', () => {
  assert.equal(partsOf('British Empire', 1931).some(({ name }) => name === 'Commonwealth of Australia'), true)
  assert.equal(partsOf('British Empire', 1932).some(({ name }) => name === 'Commonwealth of Australia'), false)
  assert.equal(landsOf('Commonwealth of Australia', 1932).length, 1)
  assert.equal(partsOf('Kingdom of Belgium', 1907).length, 1)
  assert.equal(partsOf('Kingdom of Belgium', 1908).length, 2)
})

test('rival states that shared a region are not one empire', () => {
  assert.deepEqual(landsOf('Taifas of Iberia', 1050), [])
  assert.ok(at(1050).borders.features.some(({ properties: { name, whole } }) => name === 'Taifa of Toledo' && whole === name))
})

test('Iran and Indonesia have their own names from 1895 to 1897', () => {
  const [iran] = landsOf('Qajar Dynasty', 1896)
  assert.equal(landsOf('Netherlands', 1896).includes(iran), false)
  const holder = (place: [number, number]) => historyAt(place).find(({ from, to }) => from <= 1896 && 1896 <= to)?.name
  assert.equal(holder([51.3, 35.7]), 'Qajar Dynasty')
  assert.equal(holder([51, 34.6]), 'Qajar Dynasty')
  assert.equal(holder([107, -6.9]), 'Dutch East Indies')
})
