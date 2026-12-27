import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { EMPIRES, LEFTOVERS, MEMBERS, SWAPPED } from '../data/empires.ts'
import { addEmpire } from './empires.ts'
import type { TerritoryTopology } from './territories.ts'

const topology: TerritoryTopology = JSON.parse(readFileSync('public/data/territories.topo.json', 'utf8'))
const rows = topology.objects.territories.geometries.map(({ properties }) => properties)
const names = new Set(rows.map(({ name }) => name))
const groups = new Set(rows.flatMap(({ memberOf = [] }) => memberOf))

test('splits a row where it joins or leaves an empire', () => {
  const row = { name: 'Commonwealth of Australia', from: 1905, to: 1942 }
  assert.deepEqual(addEmpire(row), [
    { ...row, to: 1931, empire: 'British Empire' },
    { ...row, from: 1932 },
  ])
  const other = { name: 'Mexico', from: 1868, to: 1912 }
  assert.deepEqual(addEmpire(other), [other])
})

test('every hand-written name is in the data', () => {
  for (const { group } of EMPIRES) assert.ok(!group || groups.has(`(${group})`), group)
  for (const { name, wiki } of EMPIRES) assert.ok(wiki || names.has(name), name)
  for (const name of LEFTOVERS) assert.ok(names.has(name), name)
  for (const { states, from, to } of SWAPPED) {
    for (const state of states) assert.ok(rows.some((r) => r.name === state && r.from === from && r.to === to), state)
  }
  for (const { state, empire, from, to } of MEMBERS) {
    assert.ok(rows.some((row) => row.name === state && row.from <= to && row.to >= from), `${state} ${from}`)
    const known = EMPIRES.some(({ name }) => name === empire)
    assert.ok(known || rows.some((row) => row.name === empire && row.from <= to && row.to >= from), `${empire} ${from}`)
  }
})
