import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mentions, toChronicle, toSentences } from './chronicle.ts'

const article = `The Test War was a war in 1864.
It began in late 1864, after a long dispute about the river.

== Background ==
In 1864, the two countries had already argued about the river for years.

== Course ==
=== First battles (1865) ===
In May 1865, Gen. J. Smith crossed the river with a small army. He won in 1865, which surprised many people at the time.
The army had 1,865 men and 40 guns when it reached the city walls.

== Legacy ==
In 1865, a museum about the war opened in the capital city.`

test('takes the sentences about each year and leaves out other parts of the article', () => {
  const chronicle = toChronicle(article, [1864, 1865, 1866])
  assert.deepEqual(chronicle.get(1864), [{ text: 'It began in late 1864, after a long dispute about the river.' }])
  assert.deepEqual(chronicle.get(1865)?.map(({ text }) => text), [
    'In May 1865, Gen. J. Smith crossed the river with a small army.',
    'He won in 1865, which surprised many people at the time.',
  ])
  assert.equal(chronicle.get(1865)?.[0].section, 'First battles (1865)')
  assert.equal(chronicle.has(1866), false)
})

test('a short name does not end a sentence', () => {
  assert.deepEqual(toSentences('Gen. J. Smith won. Then he left.'), ['Gen. J. Smith won.', 'Then he left.'])
})

test('a small number is only a year if the words around it say so', () => {
  for (const text of ['in 312, he won', 'in 312 AD he won', 'on 28 October 312.', 'AD 312 was cold']) assert.match(text, mentions(312))
  for (const text of ['312 ships', 'in 312 BC he won', '1,312 men', 'in 312 villages']) assert.doesNotMatch(text, mentions(312))
  for (const text of ['in 218 BC he won', 'from 218–201 BC', 'By spring 218, he left']) assert.match(text, mentions(-218))
  assert.doesNotMatch('in 218 AD he won', mentions(-218))
})
