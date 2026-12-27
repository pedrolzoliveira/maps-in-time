import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readInfobox, readReligions } from './infobox.ts'

const names = (value: string) => readReligions(value).map(({ name }) => name)

test('reads the fields of an infobox, with templates inside them', () => {
  const fields = readInfobox('{{Short description|x}}\n{{Infobox country\n| religion = {{hlist|[[Islam]]|[[Judaism|Jewish]]}}\n| religion_year = 2021\n}} text | religion = no')
  assert.deepEqual(fields, { religion: '{{hlist|[[Islam]]|[[Judaism|Jewish]]}}', religion_year: '2021' })
})

test('reads percentages, and only the top of a tree', () => {
  const value = '{{ublist |{{Tree list}}\n* 91.0% [[Christianity]]\n** 83.3% [[Eastern Orthodoxy]]\n** 7.7% other [[List|Christian]]\n{{Tree list/end}}\n|7.8% [[Irreligion|no religion]]\n|1.2% other}}'
  assert.deepEqual(readReligions(value), [{ name: 'Christianity', percent: 91 }, { name: 'No religion', percent: 7.8 }])
})

test('reads years and minorities', () => {
  assert.deepEqual(readReligions('[[Anglo-Saxon paganism]] (before 7th century)<br />[[Christianity]] (after 7th century)'), [
    { name: 'Germanic paganism', to: 601 },
    { name: 'Christianity', from: 601 },
  ])
  assert.deepEqual(readReligions('Majority: [[Sunni Islam]], minorities: [[Christianity]]'), [{ name: 'Sunni Islam' }, { name: 'Christianity', minor: true }])
})

test('a specific name is not read again as a general one', () => {
  assert.deepEqual(names('[[Eastern Catholic Churches|Greek Catholic]], [[Russian Orthodox Church]]'), ['Eastern Catholic Churches', 'Russian Orthodox Church'])
  assert.deepEqual(names('[[Chinese folk religion]]'), ['Chinese folk religion'])
  assert.deepEqual(names('[[Secular state]]'), [])
})
