import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deflateSync } from 'node:zlib'
import { decodePng } from './pngread.ts'

const chunk = (type: string, body: Uint8Array) => {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(body.length)
  return Buffer.concat([length, Buffer.from(type), body, Buffer.alloc(4)])
}
const picture = (colorType: number, rows: number[][]) =>
  Buffer.concat([
    Buffer.alloc(8),
    chunk('IHDR', Uint8Array.of(0, 0, 0, 2, 0, 0, 0, rows.length, 8, colorType, 0, 0, 0)),
    chunk('IDAT', deflateSync(Uint8Array.from(rows.flat()))),
    chunk('IEND', new Uint8Array()),
  ])

test('reads every way of storing a row', () => {
  const { width, height, pixels } = decodePng(
    picture(6, [
      [0, 1, 2, 3, 4, 5, 6, 7, 8],
      [1, 1, 2, 3, 4, 4, 4, 4, 4],
      [2, 0, 0, 0, 0, 1, 1, 1, 1],
      [3, 1, 1, 1, 1, 0, 0, 0, 0],
      [4, 1, 0, 0, 0, 0, 0, 0, 0],
    ]),
  )
  assert.deepEqual([width, height], [2, 5])
  assert.deepEqual([...pixels], [
    1, 2, 3, 4, 5, 6, 7, 8,
    1, 2, 3, 4, 5, 6, 7, 8,
    1, 2, 3, 4, 6, 7, 8, 9,
    1, 2, 2, 3, 3, 4, 5, 6,
    2, 2, 2, 3, 3, 4, 5, 6,
  ])
})

test('refuses other kinds of pictures', () => {
  assert.throws(() => decodePng(picture(3, [[0, 1, 2]])), /not supported/)
})
