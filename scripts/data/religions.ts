import { readFile, writeFile } from 'node:fs/promises'
import { BEGAN, NOT_RELIGIONS, RELIGION_NAMES, SAME_RELIGION, WRONG_LISTS } from '../../data/religions.ts'
import type { Recorded, Religions } from '../../src/religions.ts'
import type { TerritoryTopology } from '../../src/territories.ts'
import { ask } from './query.ts'
import { yearOf } from './wikidata.ts'

const OUTPUT = 'public/data/religions.json'

// P140 is "religion or worldview" and P3075 "official religion".
const religionsOf = (values: string) => `
  SELECT DISTINCT ?item ?religion ?name ?since ?until WHERE {
    VALUES ?item { ${values} }
    VALUES (?claim ?value) { (p:P140 ps:P140) (p:P3075 ps:P3075) }
    ?item ?claim ?s. ?s ?value ?religion; wikibase:rank ?rank.
    FILTER(?rank != wikibase:DeprecatedRank && isIRI(?religion))
    OPTIONAL { ?s pq:P580 ?since } OPTIONAL { ?s pq:P582 ?until }
    ?religion rdfs:label ?name. FILTER(LANG(?name) = "en")
  }`

const capitalized = (name: string) => name[0].toUpperCase() + name.slice(1)

const topology: TerritoryTopology = JSON.parse(await readFile('public/data/territories.topo.json', 'utf8'))
const states = topology.objects.territories.geometries.map(({ properties }) => properties)
const wrong = new Map(states.flatMap(({ name, wikidata }) => (wikidata && WRONG_LISTS[name] ? [[wikidata, WRONG_LISTS[name]]] : [])))
const rows = await ask([...new Set(states.flatMap(({ wikidata }) => wikidata ?? []))], religionsOf)

const names = new Map(rows.map(({ religion, name }) => [religion!, name!]))
const recorded: Religions['recorded'] = {}
const listed: Religions['religions'] = {}
for (const { item, religion, since, until } of rows) {
  const id = SAME_RELIGION[religion!] ?? religion!
  const exclusion = wrong.get(item!)
  if (NOT_RELIGIONS.has(id) || (exclusion && (exclusion.religions?.includes(id) ?? true))) continue
  const name = RELIGION_NAMES[id] ?? capitalized(names.get(id) ?? '')
  if (!name) throw new Error(`${id} has no name. Add it to RELIGION_NAMES.`)
  listed[id] = { name, ...(BEGAN[id] && { from: BEGAN[id] }) }
  const [from, to] = [yearOf(since), yearOf(until)]
  const list = (recorded[item!] ??= [])
  const known = list.find((entry) => entry.id === id)
  if (!known) list.push({ id, ...(from && { from }), ...(to && { to }) })
  // Two statements about one religion: the wider range counts.
  else {
    if (!from) delete known.from
    if (!to) delete known.to
  }
}
const sorted = (list: Recorded[]) => list.sort((a, b) => listed[a.id].name.localeCompare(listed[b.id].name))
for (const list of Object.values(recorded)) sorted(list)

await writeFile(OUTPUT, JSON.stringify({ religions: listed, recorded } satisfies Religions))
console.log(`${Object.keys(recorded).length} states have a religion in Wikidata`)
