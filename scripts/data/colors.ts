import type { Territory } from './transform.ts'

export interface Shape {
  properties: Territory
  /** TopoJSON arc indexes, nested to any depth. An arc used backwards is stored as ~index. */
  arcs: unknown[]
}

/** Members of one empire share a color. */
export const colorKey = ({ name, memberOf }: Pick<Territory, 'name' | 'memberOf'>) =>
  (memberOf?.[0] ?? name).replace(/^\(|\)$/g, '')

/**
 * Picks a color number for each name, so that it stays the same through time while neighbours differ
 * wherever possible. Neighbours are shapes that share an arc in the same year.
 */
export function assignColors(shapes: Shape[], colors: number): Map<string, number> {
  const users = new Map<number, Set<Territory>>()
  for (const { arcs, properties } of shapes) {
    for (const arc of arcs.flat(Infinity) as number[]) {
      const index = arc < 0 ? ~arc : arc
      users.set(index, (users.get(index) ?? new Set()).add(properties))
    }
  }

  // How much it matters that two names differ: the years they were neighbours, for each shared arc.
  const neighbours = new Map<string, Map<string, number>>()
  const add = (a: string, b: string, weight: number) => {
    const row = neighbours.get(a) ?? new Map<string, number>()
    neighbours.set(a, row.set(b, (row.get(b) ?? 0) + weight))
  }
  for (const { properties } of shapes) neighbours.set(colorKey(properties), new Map())
  for (const set of users.values()) {
    const territories = [...set]
    territories.forEach((a, i) => {
      for (const b of territories.slice(i + 1)) {
        const years = Math.min(a.to, b.to) - Math.max(a.from, b.from) + 1
        const [keyA, keyB] = [colorKey(a), colorKey(b)]
        if (years <= 0 || keyA === keyB) continue
        add(keyA, keyB, years)
        add(keyB, keyA, years)
      }
    })
  }

  const total = (key: string) => [...neighbours.get(key)!.values()].reduce((sum, weight) => sum + weight, 0)
  const totals = new Map([...neighbours.keys()].map((key) => [key, total(key)]))
  const order = [...neighbours.keys()].sort((a, b) => totals.get(b)! - totals.get(a)! || (a < b ? -1 : 1))

  const assigned = new Map<string, number>()
  const used = new Array<number>(colors).fill(0)
  // The first pass only knows the names placed so far, so later passes fix what it got wrong.
  for (let pass = 0; pass < 5; pass++) {
    for (const key of order) {
      const cost = new Array<number>(colors).fill(0)
      for (const [other, weight] of neighbours.get(key)!) {
        const color = assigned.get(other)
        if (color !== undefined) cost[color] += weight
      }
      const current = assigned.get(key)
      if (current !== undefined) used[current]--
      // On a tie, take the least used color so that the map is varied.
      let best = 0
      for (let color = 1; color < colors; color++) {
        if (cost[color] < cost[best] || (cost[color] === cost[best] && used[color] < used[best])) best = color
      }
      used[best]++
      assigned.set(key, best)
    }
  }
  return assigned
}
