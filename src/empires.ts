import { EMPIRES, LEFTOVERS, MEMBERS, SWAPPED } from '../data/empires.ts'
import type { Territory } from '../scripts/data/transform.ts'
import { yearAfter, yearBefore } from './timeline.ts'

/** A territory of the data, with the empire it was part of. */
export interface State extends Territory {
  empire?: string
  /** Its position in the border data, where its population is listed too. */
  row?: number
}

/** The largest unit a territory was part of: its empire, or otherwise the state itself. */
export const wholeOf = ({ name, empire }: Pick<State, 'name' | 'empire'>) => empire ?? name

/** Whether a territory is what a name stands for, either as a state or as a part of an empire. */
export const belongsTo = (name: string, territory: Pick<State, 'name' | 'empire'>) =>
  territory.name === name || territory.empire === name

interface Rule {
  empire: string
  from: number
  to: number
}

const overlaps = (row: Territory) => (rule: { from: number; to: number }) => rule.from <= row.to && rule.to >= row.from

/** Every empire a row was in, most important first. */
function rulesFor(row: Territory): Rule[] {
  const groups = EMPIRES.filter(({ group }) => row.memberOf?.includes(`(${group})`)).map(
    ({ name, from = -Infinity, to = Infinity }): Rule => ({ empire: name, from, to }),
  )
  return [...groups, ...MEMBERS.filter(({ state }) => state === row.name)].filter(overlaps(row))
}

/** Gives each shape its right properties where the data swapped those of two states. */
export function unswap<T extends { properties: Territory }>(shapes: T[]): T[] {
  const result = [...shapes]
  for (const { states, from, to } of SWAPPED) {
    const [a, b] = states.map((state) =>
      shapes.findIndex(({ properties: p }) => p.name === state && p.from === from && p.to === to),
    )
    if (a < 0 || b < 0) continue
    result[a] = { ...shapes[a], properties: shapes[b].properties }
    result[b] = { ...shapes[b], properties: shapes[a].properties }
  }
  return result
}

/** Adds its empire to a row. A row that joins or leaves an empire partway is split there. */
export function addEmpire(row: Territory): State[] {
  const rules = rulesFor(row)
  if (!rules.length) return [row]
  const starts = new Set([row.from])
  for (const { from, to } of rules) {
    if (from > row.from) starts.add(from)
    if (to < row.to) starts.add(yearAfter(to))
  }
  const years = [...starts].sort((a, b) => a - b)
  return years.map((from, i): State => {
    const to = i + 1 < years.length ? yearBefore(years[i + 1]) : row.to
    const empire = rules.find((rule) => rule.from <= from && to <= rule.to)?.empire
    return { ...row, from, to, ...(empire && { empire, name: LEFTOVERS.has(row.name) ? empire : row.name }) }
  })
}
