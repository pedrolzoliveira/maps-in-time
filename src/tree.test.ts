import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Entry } from './search.ts'
import { describeLink } from './tree.ts'

const entry: Entry = { name: 'A', from: 1, to: 2, territories: [] }

test('a link says what happened to the land', () => {
  const large = { entry, share: 0.52, ownShare: 1, year: 1294 }
  assert.equal(describeLink(large, 'before'), 'Held 52% of this land until 1294')
  assert.equal(describeLink(large, 'after'), 'Took over 52% of this land in 1294')
})

test('a large neighbour that took a little is described by this land', () => {
  const russia = { entry, share: 0.03, ownShare: 0.005, year: 1877 }
  assert.equal(describeLink(russia, 'after'), 'Took over 3% of this land in 1877')
})

test('a small state is described by its own land', () => {
  const small = { entry, share: 0.001, ownShare: 0.9, year: 1962 }
  assert.equal(describeLink(small, 'before'), 'Lost 90% of its own land here after 1962')
  assert.equal(describeLink(small, 'after'), 'Got 90% of its own land from here in 1962')
})
