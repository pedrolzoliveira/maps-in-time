import { readFile, writeFile } from 'node:fs/promises'
import type { TerritoryTopology } from '../../src/territories.ts'
import { type Item, linkedIds, toSuccession } from './wikidata.ts'

const TERRITORIES = 'public/data/territories.topo.json'
const OUTPUT = 'public/data/succession.json'
/** The most that Wikidata gives in one answer. */
const BATCH = 50
/** How far to look past the states on the map, so that one missing state doesn't break a chain. */
const HOPS = 2
const TRIES = 5

const wait = (seconds: number) => new Promise((resolve) => setTimeout(resolve, seconds * 1000))

async function fetchItems(ids: string[]): Promise<Item[]> {
  const query = new URLSearchParams({
    action: 'wbgetentities',
    format: 'json',
    props: 'labels|claims',
    languages: 'en|mul',
    maxlag: '5',
    ids: ids.join('|'),
  })
  for (let tries = 1; ; tries++) {
    const response = await fetch(`https://www.wikidata.org/w/api.php?${query}`, {
      headers: { 'User-Agent': 'succession-data-script/1.0' },
    })
    const answer = response.ok ? await response.json() : undefined
    if (answer?.entities) return (Object.values(answer.entities) as (Item & { missing?: string })[]).filter((item) => item.missing === undefined)
    if (tries === TRIES) throw new Error(`Wikidata answered ${response.status}: ${JSON.stringify(answer?.error)}`)
    await wait(Number(response.headers.get('retry-after')) || 5 * tries)
  }
}

const topology: TerritoryTopology = JSON.parse(await readFile(TERRITORIES, 'utf8'))
const onMap = new Set(topology.objects.territories.geometries.flatMap(({ properties }) => properties.wikidata ?? []))
const items = new Map<string, Item>()
let wanted = [...onMap]
for (let hop = 0; hop <= HOPS && wanted.length; hop++) {
  const found: Item[] = []
  for (let i = 0; i < wanted.length; i += BATCH) found.push(...(await fetchItems(wanted.slice(i, i + BATCH))))
  for (const item of found) items.set(item.id, item)
  console.log(`${found.length} items read, ${hop} links from the map`)
  wanted = [...new Set(found.flatMap(linkedIds))].filter((id) => !items.has(id))
}

const data = toSuccession([...items.values()])
// An item without links says nothing here. The view treats it like one that is missing.
const linked = Object.fromEntries(Object.entries(data).filter(([, { before, after }]) => before || after))
await writeFile(OUTPUT, JSON.stringify(linked))
const covered = [...onMap].filter((id) => linked[id]).length
console.log(`${covered} of ${onMap.size} states on the map have links`)
