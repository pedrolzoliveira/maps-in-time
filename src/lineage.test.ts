import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createLineages, type Occupant } from './lineage.ts'
import { atlas, groupEmpires, type TerritoryTopology } from './territories.ts'

const topology = groupEmpires(JSON.parse(readFileSync('public/data/territories.topo.json', 'utf8')) as TerritoryTopology)
const { geometryOf, boxAround, locate } = atlas(topology)
const lineageOf = createLineages(
  topology.objects.territories.geometries.map(({ properties }) => properties),
  geometryOf,
  boxAround,
  (index) => locate(index).place,
)
const names = (relatives: Occupant[]) => relatives.map(({ entry }) => entry.name)

test('the Mongol Empire splits into its four khanates', () => {
  const { entry, after } = lineageOf('Mongol Empire', 1250)!
  assert.equal(entry.from, 1206)
  assert.deepEqual(names(after).slice(0, 4), ['Yuan Dynasty', 'Golden Horde', 'Ilkhanate', 'Chagatai Khanate'])
  assert.equal(after[0].year, 1294)
})

test('China shows the states that were on its land', () => {
  const china = lineageOf("People's Republic of China", 2024)!
  assert.deepEqual(names(china.before).slice(0, 2), ['Republic of China', 'Communist Party of China'])
  assert.deepEqual(china.after, [])
  for (const name of ['Shang Dynasty', 'Qin', 'Chu', 'Shu Han', 'Tibet', 'Qing Dynasty']) {
    assert.ok(names(china.everyone).includes(name), name)
  }
  const kingdoms = china.holders(230).map(({ name }) => name)
  for (const name of ['Cao Wei', 'Eastern Wu', 'Shu Han']) assert.ok(kingdoms.includes(name), name)
})

test('shares are parts of the land', () => {
  for (const name of ['Mongol Empire', 'Roman Empire', 'Principality of Monaco', 'Russian Empire']) {
    const { before, after, everyone } = lineageOf(name, 1800)!
    for (const list of [before, after]) assert.ok(list.reduce((sum, { share }) => sum + share, 0) <= 1.0001, name)
    assert.ok(everyone.every(({ share }) => share >= 0.01 && share <= 1.0001), name)
  }
})

test('a name that returns after a long absence is a separate state', () => {
  assert.notEqual(lineageOf('Kingdom of Serbia', 1300)?.entry.from, lineageOf('Kingdom of Serbia', 1900)?.entry.from)
  assert.equal(lineageOf('Atlantis', 1800), undefined)
})

test('an empire is followed with all of its parts', () => {
  const { land, greatest, holders } = lineageOf('British Empire', 1900)!
  assert.ok(land.length > 5)
  assert.ok(greatest >= 1915 && greatest <= 1922, String(greatest))
  assert.equal(holders(greatest)[0].name, 'British Empire')
  assert.equal(lineageOf('Republic of India', 2000)!.before[0].entry.name, 'British Empire')
  assert.equal(lineageOf('British Raj', 1900)!.before[0].entry.name, 'British East India Company')
})

test('the tree has every state that came out of an empire, but not slivers from simplified borders', () => {
  const british = lineageOf('British Empire', 1900)!.linked
  for (const name of ['Canada', 'Republic of India', 'Jamaica', 'Malta', 'Grenada']) assert.ok(names(british.after).includes(name), name)
  assert.ok(names(british.before).includes('Kingdom of Fiji'))
  assert.ok(names(british.before).includes('Ottoman Empire'))
  assert.ok(!names(british.before).includes('Russian Empire'))

  assert.deepEqual(names(lineageOf('Roman Empire', 100)!.linked.after).slice(0, 2), ['Western Roman Empire', 'Eastern Roman Empire'])

  const mongol = lineageOf('Mongol Empire', 1250)!.linked
  assert.deepEqual(names(mongol.after).slice(0, 4), ['Yuan Dynasty', 'Golden Horde', 'Ilkhanate', 'Chagatai Khanate'])
  assert.deepEqual(names(lineageOf("People's Republic of China", 2024)!.linked.before), [
    'Republic of China', 'Communist Party of China', 'Tibet', 'East Turkestan Republic',
    // Macau, until 1999.
    'Portugal',
  ])
})
