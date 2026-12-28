import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Color, createEncoder, pickColors } from './gifencoder.ts'

const SEA: Color = [219, 228, 230]
const INK: Color = [43, 47, 51]
const picture = (...colors: Color[]) => new Uint8ClampedArray(colors.flatMap((color) => [...color, 255]))

test('keeps the main colors exactly, and never has more than fit', () => {
  const noise = new Uint8Array(40_000).map((_, i) => (i * 7919) % 256)
  const colors = pickColors([SEA, INK], noise)
  assert.deepEqual(colors.slice(0, 2), [SEA, INK])
  assert.ok(colors.length <= 255)
})

test('writes a GIF with a picture for each year', () => {
  const pictures = [picture(SEA, SEA, SEA, INK), picture(SEA, INK, SEA, INK), picture(INK, INK, INK, INK)]
  const encoder = createEncoder(2, 2, [SEA, INK], new Uint8Array(pictures[0]))
  for (const pixels of pictures) encoder.add(pixels, 100)
  const bytes = encoder.finish()
  assert.equal(new TextDecoder().decode(bytes.slice(0, 6)), 'GIF89a')
  assert.deepEqual([...bytes.slice(6, 10)], [2, 0, 2, 0])
  assert.deepEqual([...bytes.slice(13, 19)], [...SEA, ...INK])
  // Each picture starts with this, and says how long it stays.
  const starts = [...bytes.keys()].filter((i) => bytes[i] === 0x21 && bytes[i + 1] === 0xf9)
  assert.deepEqual(starts.map((i) => bytes[i + 4]), [10, 10, 10])
  assert.equal(bytes.at(-1), 0x3b)
})
