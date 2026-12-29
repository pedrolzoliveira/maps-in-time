import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseSource } from './estimates.ts'

test('an address without a known source shows HYDE', () => {
  assert.equal(parseSource('stadester'), 'stadester')
  for (const text of [null, '', 'other']) assert.equal(parseSource(text), 'hyde')
})
