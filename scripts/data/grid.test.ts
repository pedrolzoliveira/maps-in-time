import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addCover, createCounter, HEIGHT, moveAshore, spansOf, WIDTH } from './grid.ts'

/** A box from a corner in the north-west, in cells of the grid. */
const box = (x: number, y: number, width: number, height: number) => {
  const [west, east] = [x, x + width].map((cells) => cells / 12 - 180)
  const [north, south] = [y, y + height].map((cells) => 90 - cells / 12)
  return spansOf({ type: 'Polygon', coordinates: [[[west, north], [east, north], [east, south], [west, south], [west, north]]] })
}
const near = (value: number, expected: number) => assert.ok(Math.abs(value - expected) < 0.01, `${value}, not ${expected}`)

test('counts the people of each cell by the land that a shape has in it', () => {
  const land = [box(10, 10, 2, 2), box(12, 10, 0.5, 2)]
  const people = new Float32Array(WIDTH * HEIGHT)
  people[10 * WIDTH + 10] = 100
  people[10 * WIDTH + 12] = 40
  // This cell is all sea on the map, so its people move to the closest land.
  people[10 * WIDTH + 13] = 7
  const cover = new Float32Array(people.length)
  addCover(cover, land)
  const count = createCounter(people, cover, moveAshore(cover))
  near(count(land[0]), 100)
  near(count(land[1]), 47)
  near(count(box(10, 10, 0.5, 2)), 50)
})
