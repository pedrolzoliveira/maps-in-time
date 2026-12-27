import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assignColors, type Shape } from './colors.ts'

const shape = (name: string, arcs: number[], from = 1800, to = 1900, memberOf?: string[]): Shape => ({
  properties: { name, from, to, ...(memberOf && { memberOf }) },
  arcs: [arcs],
})

test('neighbours get different colors, also when an arc is used backwards', () => {
  const colors = assignColors([shape('A', [0, 1]), shape('B', [~0, 2]), shape('C', [~1, ~2])], 3)
  assert.equal(new Set(colors.values()).size, 3)
})

test('members of one empire share a color', () => {
  const colors = assignColors([shape('British Raj', [0], 1859, 1867, ['(British Empire)']), shape('British Empire', [~0])], 3)
  assert.deepEqual([...colors.keys()], ['British Empire'])
})
