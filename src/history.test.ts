import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Territory } from '../scripts/data/transform.ts'
import { contains, prefer, toPeriods } from './history.ts'
import { atlas, groupEmpires } from './territories.ts'

const { historyAt, historyOf } = atlas(groupEmpires(JSON.parse(readFileSync('public/data/territories.topo.json', 'utf8'))))
const summary = (point: [number, number]) => historyAt(point).map(({ name, from, to }) => [from, to, name])

test('joins rows with the same name and keeps the gaps', () => {
  const periods = toPeriods([
    { name: 'B', from: 1, to: 1900 },
    { name: 'A', from: -100, to: -51 },
    { name: 'A', from: -50, to: -1 },
    { name: 'B', from: 1950, to: 2024 },
  ])
  assert.deepEqual(periods.map(({ name, from, to }) => [from, to, name]), [
    [-3400, -101, undefined], [-100, -1, 'A'], [1, 1900, 'B'], [1901, 1949, undefined], [1950, 2024, 'B'],
  ])
})

test('a hole is not part of a territory', () => {
  const square = (from: number, to: number) => [[from, from], [to, from], [to, to], [from, to], [from, from]]
  const geometry = { type: 'Polygon' as const, coordinates: [square(0, 10), square(4, 6)] }
  assert.deepEqual([[1, 1], [5, 5], [11, 1]].map((point) => contains(geometry, point)), [true, false, false])
})

test('gives the history of real places', () => {
  const berlin = summary([13.4, 52.5])
  assert.deepEqual(berlin.slice(-3), [
    [1945, 1948, 'Union of Soviet Socialist Republics'],
    [1949, 1990, 'German Democratic Republic'],
    [1991, 2024, 'Federated Republic of Germany'],
  ])
  assert.deepEqual(summary([-99.1, 19.4]).slice(-3), [[1868, 1912, 'Mexico'], [1913, 1919, undefined], [1920, 2024, 'Mexico']])
})

test('open sea has no history', () => assert.deepEqual(historyAt([-30, 0]), []))

test('gives the years a state is on the map', () => {
  const years = (name: string) => historyOf(name).map(({ from, to }) => [from, to])
  assert.deepEqual(years('Mexico').slice(-2), [[1868, 1912], [1920, 2024]])
  assert.deepEqual(years('Atlantis'), [])
})

test('the preferred state gets the shared years, and the other keeps the rest', () => {
  const row = (name: string, from: number, to: number) => ({ name, from, to }) as Territory
  const left = prefer('A', [row('A', 1000, 1100), row('B', 900, 1200), row('C', 1050, 1060)])
  assert.deepEqual(left, [row('A', 1000, 1100), row('B', 900, 999), row('B', 1101, 1200)])
})
