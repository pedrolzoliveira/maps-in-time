import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { ADDED, JEWISH_STATES, RELIGIONS, TODAY_FROM, WRONG_LISTS } from '../../data/religions.ts'
import type { ReligionList, Religions } from '../../src/religions.ts'
import type { TerritoryTopology } from '../../src/territories.ts'
import { LAST_YEAR } from '../../src/timeline.ts'
import { type Listed, readInfobox, readReligions } from './infobox.ts'
import { ask } from './query.ts'
import { yearOf } from './wikidata.ts'

const OUTPUT = 'public/data/religions.json'
/** What Wikipedia answered, kept so that running this again doesn't ask for it again. Delete it to read the articles anew. */
const CACHE = 'data/raw/infoboxes.json'
const BATCH = 20

const topology: TerritoryTopology = JSON.parse(await readFile('public/data/territories.topo.json', 'utf8'))
const states = topology.objects.territories.geometries.map(({ properties }) => properties).filter(({ name }) => !WRONG_LISTS[name])

const wait = (seconds: number) => new Promise((resolve) => setTimeout(resolve, seconds * 1000))

interface Answer {
  query?: {
    normalized?: { from: string; to: string }[]
    redirects?: { from: string; to: string }[]
    pages?: { title: string; revisions?: { slots: { main: { content: string } } }[] }[]
  }
}

/** Reads the first section of articles, slowly enough for Wikipedia. */
async function readArticles(titles: string[]): Promise<Record<string, Record<string, string>>> {
  const known: Record<string, Record<string, string>> = await readFile(CACHE, 'utf8').then(JSON.parse, () => ({}))
  await mkdir('data/raw', { recursive: true })
  const wanted = titles.filter((title) => !known[title])
  for (let i = 0; i < wanted.length; ) {
    const batch = wanted.slice(i, i + BATCH)
    const response = await fetch('https://en.wikipedia.org/w/api.php', {
      method: 'POST',
      headers: { 'User-Agent': 'historical-map-data/1.0' },
      body: new URLSearchParams({
        action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', rvsection: '0', redirects: '1',
        format: 'json', formatversion: '2', titles: batch.join('|'),
      }),
    })
    if (response.status === 429) {
      await wait(Number(response.headers.get('retry-after') ?? 30) + 2)
      continue
    }
    if (!response.ok) throw new Error(`Wikipedia answered ${response.status}`)
    const { query = {} } = (await response.json()) as Answer
    const moved = new Map([...(query.normalized ?? []), ...(query.redirects ?? [])].map(({ from, to }) => [from, to]))
    const pages = new Map(query.pages?.map((page) => [page.title, page.revisions?.[0].slots.main.content ?? '']))
    for (const title of batch) {
      let target = title
      for (let hops = 0; hops < 3; hops++) target = moved.get(target) ?? target
      const { religion, common_religion, religions, state_religion, religion_year } = readInfobox(pages.get(target) ?? '')
      known[title] = { religion: religion || common_religion || religions || state_religion || '', year: religion_year ?? '' }
    }
    i += BATCH
    await writeFile(CACHE, JSON.stringify(known))
    console.log(`Read ${Math.min(i, wanted.length)} of ${wanted.length} articles`)
    await wait(3)
  }
  return known
}

/** Leaves out the general name of a religion where one of its branches is listed too. */
function withoutGeneral(items: Listed[]): Listed[] {
  const isAbove = (name: string, of: string): boolean => {
    const above = RELIGIONS.find((religion) => religion.name === of)?.branchOf
    return above !== undefined && (above === name || isAbove(name, above))
  }
  return items.filter(({ name, percent }) => percent !== undefined || !items.some((other) => isAbove(name, other.name)))
}

const titleOf = (wiki: string) => wiki.replaceAll('_', ' ')
const titles = [...new Set(states.flatMap(({ wiki }) => (wiki && !wiki.includes('wikipedia.org') ? [titleOf(wiki)] : [])))]
const articles = await readArticles(titles)
const lists: Religions['lists'] = {}
for (const title of titles) {
  const { religion, year } = articles[title]
  const items = withoutGeneral(readReligions(religion))
  if (!items.length) continue
  // Where all are called a minority, the main belief is one that is not in our list, such as a philosophy.
  if (items.every(({ minor }) => minor)) for (const item of items) delete item.minor
  if (items.length > 1 && !JEWISH_STATES.includes(title))
    for (const item of items) if (item.name === 'Judaism' && item.percent === undefined) item.minor = true
  const ends = Math.max(...states.filter(({ wiki }) => wiki && titleOf(wiki) === title).map(({ to }) => to))
  const about = Number(/\b\d{4}\b/.exec(year)?.[0]) || undefined
  const isToday = items.some(({ percent }) => percent !== undefined) && (about ? about >= TODAY_FROM : ends === LAST_YEAR)
  lists[title] = { page: title, ...(about && { year: about }), ...(isToday && { from: TODAY_FROM }), items }
}

// Wikidata fills in where Wikipedia has no list. P140 is "religion or worldview" and P3075 "official religion".
const religionsOf = (values: string) => `
  SELECT DISTINCT ?item ?religion ?name ?since ?until WHERE {
    VALUES ?item { ${values} }
    VALUES (?claim ?value) { (p:P140 ps:P140) (p:P3075 ps:P3075) }
    ?item ?claim ?s. ?s ?value ?religion; wikibase:rank ?rank.
    FILTER(?rank != wikibase:DeprecatedRank && isIRI(?religion))
    OPTIONAL { ?s pq:P580 ?since } OPTIONAL { ?s pq:P582 ?until }
    ?religion rdfs:label ?name. FILTER(LANG(?name) = "en")
  }`
const without = new Set(states.flatMap(({ wiki, wikidata }) => (wikidata && !(wiki && lists[titleOf(wiki)]) ? [wikidata] : [])))
const recorded = new Map<string, Listed[]>()
for (const { item, name, since, until } of await ask([...without], religionsOf)) {
  const [from, to] = [yearOf(since), yearOf(until)]
  const items = recorded.get(item!) ?? recorded.set(item!, []).get(item!)!
  for (const { name: known } of readReligions(name!))
    if (!items.some((other) => other.name === known)) items.push({ name: known, ...(from && { from }), ...(to && { to }) })
}
for (const [id, items] of recorded) if (items.length) lists[id] = { items: withoutGeneral(items).sort((a, b) => a.name.localeCompare(b.name)) } satisfies ReligionList

const names = new Set(Object.values(lists).flatMap(({ items }) => items.map(({ name }) => name)))
for (const { states: listed, religions } of ADDED) {
  for (const state of listed) if (!states.some(({ name }) => name === state)) throw new Error(`${state} is not on the map`)
  for (const name of Array.isArray(religions) ? religions : Object.keys(religions)) if (!RELIGIONS.some((religion) => religion.name === name)) throw new Error(`${name} is not in RELIGIONS`)
}
await writeFile(OUTPUT, JSON.stringify({ lists } satisfies Religions))
console.log(`${Object.keys(lists).length} lists of ${names.size} religions, ${recorded.size} of them from Wikidata`)
