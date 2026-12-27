import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { type Religions, religionsIn } from './religions.ts'

const religions: Religions = JSON.parse(readFileSync('public/data/religions.json', 'utf8'))
const HOLY_ROMAN_EMPIRE = 'Q12548'

test('a religion shows only from when it began', () => {
  assert.ok(!religionsIn(religions, HOLY_ROMAN_EMPIRE, 1400).includes('Lutheranism'))
  assert.ok(religionsIn(religions, HOLY_ROMAN_EMPIRE, 1600).includes('Lutheranism'))
})

test('keeps the years that Wikidata gives, and names a branch instead of the whole', () => {
  const data: Religions = {
    religions: { Q432: { name: 'Islam', from: 610 }, Q483654: { name: 'Sunni Islam', from: 632 }, Q9089: { name: 'Hinduism' } },
    recorded: { Q1: [{ id: 'Q9089', to: 1000 }, { id: 'Q432' }, { id: 'Q483654', from: 900 }] },
  }
  assert.deepEqual(religionsIn(data, 'Q1', 600), ['Hinduism'])
  assert.deepEqual(religionsIn(data, 'Q1', 800), ['Hinduism', 'Islam'])
  assert.deepEqual(religionsIn(data, 'Q1', 1100), ['Sunni Islam'])
  assert.deepEqual(religionsIn(data, undefined, 1100), [])
})
