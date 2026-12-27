import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { snapshots } from './territories.ts'

const at = snapshots(JSON.parse(readFileSync('public/data/territories.topo.json', 'utf8')))
const names = (year: number) => new Set(at(year).borders.features.map((f) => f.properties.name))

test('shows the territories of the chosen year only', () => {
  assert.ok(names(1889).has('Empire of Brazil'))
  assert.ok(!names(1890).has('Empire of Brazil'))
  assert.ok(names(1890).has('Brazilian Republic'))
})

test('every territory has one label with usable coordinates', () => {
  for (const year of [-3400, 1, 1800, 2024]) {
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
