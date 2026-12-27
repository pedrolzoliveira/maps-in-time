import assert from 'node:assert/strict'
import { test } from 'node:test'
import { unwrapRing } from './land.ts'

test('a ring across the 180° line stays in one piece', () => {
  const ring = [[170, 60], [179, 65], [-179, 66], [-170, 60], [170, 60]]
  assert.deepEqual(unwrapRing(ring).map(([x]) => x), [170, 179, 181, 190, 170])
})

test('a ring around the pole is left alone', () => {
  const ring = [[-170, -70], [0, -70], [170, -70], [-170, -70]]
  assert.deepEqual(unwrapRing(ring), ring)
})
