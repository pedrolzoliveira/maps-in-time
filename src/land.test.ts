import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isOnLand, unwrapPolygon } from './land.ts'

test('a ring across the 180° line stays in one piece', () => {
  const ring = [[170, 60], [179, 65], [-179, 66], [-170, 60], [170, 60]]
  assert.deepEqual(unwrapPolygon([ring])[0].map(([x]) => x), [170, 179, 181, 190, 170])
})

test('a hole moves with the land around it', () => {
  const ring = [[-170, 70], [170, 70], [20, 60], [20, 30], [170, 30], [-170, 70]]
  const hole = [[50, 40], [55, 40], [55, 45], [50, 40]]
  const [outer, inner] = unwrapPolygon([ring, hole])
  assert.deepEqual(outer.map(([x]) => x), [-170, -190, -340, -340, -190, -170])
  assert.deepEqual(inner.map(([x]) => x), [-310, -305, -305, -310])
})

test('a hole in land that does not cross the line stays where it is', () => {
  const polygon = [[[0, 0], [20, 0], [20, 20], [0, 0]], [[10, 2], [12, 2], [12, 4], [10, 2]]]
  assert.deepEqual(unwrapPolygon(polygon), polygon)
})

test('land around the pole reaches the edge of the map', () => {
  const ring = [[0, -70], [170, -70], [-170, -72], [0, -70]]
  const pole = [[0, -90], [170, -90], [-170, -90], [0, -90]]
  assert.deepEqual(unwrapPolygon([ring, pole]), [
    [[-170, -72], [0, -70], [170, -70], [180, -70], [180, -90], [-180, -90], [-180, -72], [-170, -72]],
  ])
})

test('tells land from sea, also past the 180° line', () => {
  const coordinates = unwrapPolygon([[[170, 60], [170, 70], [-170, 70], [-170, 60], [170, 60]]])
  const land = { type: 'FeatureCollection' as const, features: [{ type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates } }] }
  assert.ok(isOnLand(land, [-175, 65]))
  assert.ok(isOnLand(land, [175, 65]))
  assert.ok(!isOnLand(land, [0, 65]))
})
