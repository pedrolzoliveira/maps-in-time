import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Feature, FeatureCollection } from 'geojson'
import { inYear, transform } from './transform.ts'

const row = (properties: Record<string, unknown>, coordinates = [[[0, 0], [1, 0], [1, 1], [0, 0]]]): Feature => ({
  type: 'Feature',
  properties: { Type: 'POLITY', ...properties },
  geometry: { type: 'Polygon', coordinates },
})
const collection = (...features: Feature[]): FeatureCollection => ({ type: 'FeatureCollection', features })

test('keeps the fields the map needs', () => {
  const { territories } = transform(
    collection(row({ Name: 'British Raj', FromYear: 1859, ToYear: 1867, MemberOf: '(British Empire)', Wikipedia: 'British Raj', Wikidata: 'Q129286' })),
  )
  assert.deepEqual(territories.features[0].properties, {
    name: 'British Raj', from: 1859, to: 1867, memberOf: ['(British Empire)'], wiki: 'British Raj', wikidata: 'Q129286',
  })
})

test('leaves out composites so land is not drawn twice', () => {
  const result = transform(
    collection(row({ Name: '(British Empire)', FromYear: 1859, ToYear: 1867 }), row({ Name: 'British Raj', FromYear: 1859, ToYear: 1867 })),
  )
  assert.equal(result.composites, 1)
  assert.deepEqual(result.territories.features.map((f) => f.properties.name), ['British Raj'])
})

test('reports unusable rows instead of dropping them silently', () => {
  const { territories, rejected } = transform(
    collection(
      row({ Name: '', FromYear: 1, ToYear: 2 }),
      row({ Name: 'A', FromYear: '1', ToYear: 2 }),
      row({ Name: 'B', FromYear: 3, ToYear: 2 }),
      row({ Name: 'C', FromYear: 1, ToYear: 2 }, []),
    ),
  )
  assert.equal(territories.features.length, 0)
  assert.deepEqual(rejected.map((r) => r.reason), [
    'missing name', 'years are not integers', 'starts after it ends', 'empty geometry',
  ])
})

test('year ranges include both ends and work before year 1', () => {
  const { territories } = transform(collection(row({ Name: 'Hyksos', FromYear: -1800, ToYear: -1701 })))
  const count = (year: number) => inYear(territories.features, year).length
  assert.deepEqual([-1801, -1800, -1701, -1700].map(count), [0, 1, 1, 0])
})
