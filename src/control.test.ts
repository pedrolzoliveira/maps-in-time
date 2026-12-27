import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { MultiPolygon, Polygon } from 'geojson'
import { feature } from 'topojson-client'
import { OCCUPATIONS, SATELLITES } from '../data/control.ts'
import { decodeOccupied, groupOccupied, occupationAt, occupationsBy, satelliteIn, satellitesOf, statusOf } from './control.ts'
import { createLineages } from './lineage.ts'
import { atlas, groupEmpires, type TerritoryTopology } from './territories.ts'
import { LAST_YEAR } from './timeline.ts'

const read = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, 'utf8'))
const data: TerritoryTopology = read('territories.topo.json')
const occupied = groupOccupied(decodeOccupied(read('occupied.topo.json')), data.objects.territories.geometries.map(({ properties }) => properties))
const topology = groupEmpires(data)
const { historyAt, geometryOf, boxAround, locate } = atlas(topology)
const territories = topology.objects.territories.geometries.map(({ properties }) => properties)

const USA = 'United States of America'
const USSR = 'Union of Soviet Socialist Republics'
const PRAGUE: [number, number] = [14.6, 49.9]

const holderIn = (place: [number, number], year: number) =>
  historyAt(place).find(({ from, to }) => from <= year && year <= to)?.name
const statusIn = (place: [number, number], year: number) => {
  const found = occupationAt(occupied, place, year)
  return found && `${found.name}: ${statusOf(found)}`
}

test('tells occupied land from the land of the country that holds it', () => {
  assert.equal(statusIn([-42, 70], 1945), 'Greenland: defended by the United States')
  assert.equal(statusIn([11.6, 48.3], 1945), 'Germany: occupied by the United States')
  assert.equal(statusIn([-98, 39], 1945), undefined)
  assert.equal(statusIn([2.3, 48.7], 1942), 'France: occupied by Germany')
  assert.equal(statusIn([13, 51], 1942), undefined)
  assert.equal(statusIn([-42, 70], 1950), undefined)
})

test('lists what a country occupied in a year', () => {
  const names = occupationsBy(occupied, USA, 1945).map(({ name }) => name)
  for (const name of ['Greenland', 'Iceland', 'Germany', 'Austria']) assert.ok(names.includes(name), name)
  assert.deepEqual(occupationsBy(occupied, USA, 1960).map(({ name }) => name), ['Okinawa and nearby islands'])
})

test('an empire holds what its parts occupied', () => {
  const names = (state: string, year: number) => occupationsBy(occupied, state, year).map(({ name }) => name)
  assert.ok(names('British Empire', 1946).includes('Libya'))
  assert.ok(names('British Africa', 1946).includes('Libya'))
  assert.ok(names('Vichy France', 1944).includes('Southwestern Libya'))
  assert.ok(names('French Fourth Republic', 1950).includes('Southwestern Libya'))
  assert.ok(!names('Vichy France', 1950).length)
})

test('every occupation has an outline, an owner and sources', () => {
  for (const { name, occupier, owner, note, sources } of OCCUPATIONS) {
    assert.ok(occupied.features.some(({ properties: p }) => p.name === name && p.occupier === occupier), `${name}, ${occupier}`)
    assert.ok(owner && note && sources.length && sources.every(({ url }) => url.startsWith('https://')), name)
  }
})

test('every satellite is a separate country in all of its years', () => {
  for (const { state, patron, from, to } of SATELLITES) {
    const rows = territories.filter(({ name }) => name === state)
    assert.ok(territories.some(({ name }) => name === patron), patron)
    assert.ok(rows.some((row) => row.from <= to && row.to >= from), state)
  }
  assert.equal(satelliteIn('Czechoslovakia', 1973)?.patronName, 'Soviet Union')
  assert.equal(satelliteIn('Czechoslovakia', 1930), undefined)
  assert.ok(satellitesOf(USSR, 1973).some(({ state }) => state === 'Republic of Poland'))
})

test('gives back land that the border data gives to the wrong country', () => {
  assert.equal(holderIn(PRAGUE, 1973), 'Czechoslovakia')
  assert.equal(holderIn(PRAGUE, 1946), 'Czechoslovakia')
  assert.equal(holderIn([21, 52.2], 1950), 'Republic of Poland')
  assert.equal(holderIn([106.6, 11.3], 1970), 'Republic of Vietnam')
  assert.equal(holderIn([44.3, 33.3], 2010), 'Republic of Iraq')
  assert.equal(holderIn([37.6, 55.7], 1973), USSR)
})

test('shows what changed in 2025 and 2026, after the border data ends', () => {
  const [RAQQA, DONETSK, KYIV, KHIAM]: [number, number][] = [[39, 35.95], [37.8, 48], [30.5, 50.4], [35.61, 33.31]]
  assert.deepEqual([2024, 2025, 2026].map((year) => holderIn(RAQQA, year)), ['Syrian Mujahideen', 'Syrian Arab Republic', 'Syrian Arab Republic'])
  assert.deepEqual([2021, 2022, 2026].map((year) => statusIn(DONETSK, year)), [undefined, ...Array(2).fill('Eastern and southern Ukraine: occupied by Russia')])
  assert.equal(holderIn(KYIV, 2026), 'Ukraine')
  assert.deepEqual([2025, 2026].map((year) => statusIn(KHIAM, year)), [undefined, 'Southern Lebanon: occupied by Israel'])
  assert.ok(territories.every(({ from, to }) => from <= to && to <= LAST_YEAR))
  assert.ok(territories.filter(({ to }) => to === LAST_YEAR).length > 150)
})

test('the greatest extent of a state leaves out land it only occupied', () => {
  const lineageOf = createLineages(territories, geometryOf, boxAround, (index) => locate(index).place, occupied.features)
  const { greatest, everyone } = lineageOf(USA, 1945)!
  assert.ok(!occupationsBy(occupied, USA, greatest).some(({ name }) => name === 'Greenland'))
  assert.ok(!everyone.some(({ entry }) => entry.name === 'Greenland'))
  assert.ok(lineageOf('Nazi Germany', 1940)!.greatest < 1939)
  assert.ok(lineageOf('Empire of Japan', 1940)!.greatest < 1932)
  assert.ok(lineageOf('British Empire', 1900)!.greatest > 1918)
  assert.ok(!lineageOf('Kingdom of Norway', 1930)!.after.some(({ entry }) => entry.name === 'Nazi Germany'))
})

test('occupied outlines have no empty shapes', () => {
  for (const { geometry } of occupied.features) assert.ok((geometry as Polygon | MultiPolygon).coordinates.length)
  assert.ok(feature(topology, topology.objects.territories))
})
