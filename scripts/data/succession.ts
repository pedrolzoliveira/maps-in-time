import { readFile, writeFile } from 'node:fs/promises'
import type { TerritoryTopology } from '../../src/territories.ts'
import { PROPERTIES, type Statement, type SuccessionState, toSuccession, withoutNoise, yearOf } from './wikidata.ts'

const TERRITORIES = 'public/data/territories.topo.json'
const OUTPUT = 'public/data/succession.json'
const BATCH = 300
/** How far to look past the states on the map, so that one missing state doesn't break a chain. */
const HOPS = 2
const TRIES = 4

const wait = (seconds: number) => new Promise((resolve) => setTimeout(resolve, seconds * 1000))

type Row = Record<string, string | undefined>

/** Asks the Wikidata query service about a list of items, a batch at a time. */
async function ask(ids: string[], query: (values: string) => string): Promise<Row[]> {
  const rows: Row[] = []
  for (let i = 0; i < ids.length; i += BATCH) {
    const values = ids.slice(i, i + BATCH).map((id) => `wd:${id}`).join(' ')
    const send = () =>
      fetch('https://query.wikidata.org/sparql', {
        method: 'POST',
        headers: { Accept: 'application/sparql-results+json', 'User-Agent': 'succession-data-script/1.0' },
        body: new URLSearchParams({ query: query(values) }),
        signal: AbortSignal.timeout(65_000),
      })
    let response = await send()
    for (let tries = 1; !response.ok && tries < TRIES; tries++) {
      await wait(Number(response.headers.get('retry-after')) || 3 * tries)
      response = await send()
    }
    if (!response.ok) throw new Error(`Wikidata answered ${response.status}: ${(await response.text()).slice(0, 300)}`)
    const { results } = (await response.json()) as { results: { bindings: Record<string, { value: string }>[] } }
    for (const row of results.bindings)
      rows.push(Object.fromEntries(Object.entries(row).map(([key, { value }]) => [key, value.replace(/^.*\/(entity|statement)\//, '')])))
  }
  return rows
}

// Dates that are only known to the decade or century are left out: a precision of 9 is a year.
const dateOf = (path: string, variable: string) =>
  `OPTIONAL { ?s ${path} [ wikibase:timePrecision ?p_${variable}; wikibase:timeValue ?${variable} ] FILTER(?p_${variable} >= 9) }`

const linksOf = (values: string) => `
  SELECT DISTINCT ?item ?property ?other ?at ?since WHERE {
    VALUES (?property ?claim ?value) { ${Object.keys(PROPERTIES).map((id) => `("${id}" p:${id} ps:${id})`).join(' ')} }
    { VALUES ?item { ${values} } ?item ?claim ?s. ?s ?value ?other. }
    UNION
    { VALUES ?other { ${values} } ?s ?value ?other. ?item ?claim ?s. }
    ?s wikibase:rank ?rank. FILTER(?rank != wikibase:DeprecatedRank && isIRI(?other))
    ${dateOf('pqv:P585', 'at')} ${dateOf('pqv:P580', 'since')}
  }`

/** The truthy form of a date has no precision, so this reads the best-ranked statements in full. */
const datesOf = (values: string) => `
  SELECT DISTINCT ?item ?property ?time WHERE {
    VALUES ?item { ${values} }
    VALUES (?property ?claim ?value) { ("from" p:P571 psv:P571) ("to" p:P576 psv:P576) }
    ?item ?claim ?s. ?s a wikibase:BestRank; ?value [ wikibase:timePrecision ?precision; wikibase:timeValue ?time ].
    FILTER(?precision >= 9)
  }`

const namesOf = (values: string) => `
  SELECT ?item ?name WHERE {
    VALUES ?item { ${values} }
    OPTIONAL { ?item rdfs:label ?en. FILTER(LANG(?en) = "en") }
    OPTIONAL { ?item rdfs:label ?mul. FILTER(LANG(?mul) = "mul") }
    BIND(COALESCE(?en, ?mul) AS ?name) FILTER(BOUND(?name))
  }`

const topology: TerritoryTopology = JSON.parse(await readFile(TERRITORIES, 'utf8'))
const onMap = [...new Set(topology.objects.territories.geometries.flatMap(({ properties }) => properties.wikidata ?? []))]
const statements: Statement[] = []
const seen = new Set<string>()
let wanted = onMap
for (let hop = 0; hop <= HOPS && wanted.length; hop++) {
  for (const id of wanted) seen.add(id)
  const rows = await ask(wanted, linksOf)
  for (const { item, property, other, at, since } of rows)
    statements.push({ item: item!, property: property!, other: other!, year: yearOf(at ?? since) })
  console.log(`${wanted.length} items asked about, ${hop} links from the map: ${rows.length} links`)
  wanted = [...new Set(rows.flatMap(({ item, other }) => [item!, other!]))].filter((id) => /^Q\d+$/.test(id) && !seen.has(id))
}

const linked = [...new Set(statements.flatMap(({ item, other }) => [item, other]))].filter((id) => /^Q\d+$/.test(id))
const states = new Map<string, SuccessionState>()
for (const { item, name } of await ask(linked, namesOf)) states.set(item!, { name: name! })
for (const { item, property, time } of await ask(linked, datesOf)) {
  const state = states.get(item!)
  const year = yearOf(time)
  if (!state || !year) continue
  if (property === 'from') state.from = Math.min(state.from ?? Infinity, year)
  else state.to = Math.max(state.to ?? -Infinity, year)
}

const data = withoutNoise(toSuccession(states, statements), new Set(onMap))
await writeFile(OUTPUT, JSON.stringify(data))
console.log(`${onMap.filter((id) => data[id]).length} of ${onMap.length} states on the map have links, ${Object.keys(data).length} states in all`)
