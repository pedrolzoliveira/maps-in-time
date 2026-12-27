import { readFile, writeFile } from 'node:fs/promises'
import { EVENT_KINDS, OTHER_WARS, WAR_KINDS, WRONG_DATES } from '../../data/wars.ts'
import type { TerritoryTopology } from '../../src/territories.ts'
import { ask, type Row } from './query.ts'
import { type Item, toWars, whenOf } from './warlist.ts'

const TERRITORIES = 'public/data/territories.topo.json'
/** Campaigns have battles of their own, which can have parts too. */
const HOPS = 4

/** Keeps the order that the query is written in, because the service can take minutes to find its own. */
const IN_ORDER = 'hint:Query hint:optimizer "None".'

const kindsOfWar = (values: string) => `SELECT ?item WHERE { VALUES ?war { ${values} } ?item wdt:P279* ?war }`
const warsOf = (values: string) => `SELECT DISTINCT ?item WHERE { VALUES ?kind { ${values} } ?item wdt:P31 ?kind }`
const partsOf = (values: string) => `SELECT DISTINCT ?item ?whole WHERE { VALUES ?whole { ${values} } ?item wdt:P361 ?whole }`
const articlesOf = (values: string) => `
  SELECT ?item ?title ?fame WHERE {
    ${IN_ORDER} VALUES ?item { ${values} }
    ?article schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?title.
    ?item wikibase:sitelinks ?fame.
  }`
const kindsOf = (values: string) => `SELECT ?item ?kind WHERE { VALUES ?item { ${values} } ?item wdt:P31 ?kind }`
const datesOf = (property: string) => (values: string) => `
  SELECT DISTINCT ?item ?time ?precision ?calendar WHERE {
    ${IN_ORDER} VALUES ?item { ${values} } ?item p:${property} ?s. ?s psv:${property} ?v. ?s a wikibase:BestRank.
    ?v wikibase:timeValue ?time; wikibase:timePrecision ?precision; wikibase:timeCalendarModel ?calendar.
    FILTER(?precision >= 9)
  }`
const placesOf = (values: string) => `SELECT ?item ?place WHERE { ${IN_ORDER} VALUES ?item { ${values} } ?item wdt:P625 ?place }`
const countriesOf = (values: string) => `SELECT DISTINCT ?item ?country WHERE { ${IN_ORDER} VALUES ?item { ${values} } ?item wdt:P710 ?country }`
const namesOf = (values: string) =>
  `SELECT ?item ?name WHERE { ${IN_ORDER} VALUES ?item { ${values} } ?item skos:altLabel ?name. FILTER(LANG(?name) = "en") }`

const items = new Map<string, Item>()
const isItem = (id: string) => /^Q\d+$/.test(id)
const listOf = (rows: Row[]) => [...new Set(rows.map(({ item }) => item!))].filter(isItem)

async function addItems(ids: string[]) {
  for (const id of ids) items.set(id, { id, fame: 0, parts: new Set(), dates: [], countries: [], names: [] })
  for (const { item, title, fame } of await ask(ids, articlesOf)) Object.assign(items.get(item!)!, { title, fame: Number(fame) })
}

const kinds = [...listOf(await ask([WAR_KINDS.war], kindsOfWar)), ...WAR_KINDS.others]
await addItems([...new Set([...listOf(await ask(kinds, warsOf)), ...OTHER_WARS])])
const wars = new Set([...items.values()].filter(({ id, title }) => title && !WRONG_DATES.includes(id)).map(({ id }) => id))
console.log(`${items.size} wars and conflicts, ${wars.size} with an article`)

let wanted = [...items.keys()]
for (let hop = 0; hop < HOPS && wanted.length; hop++) {
  const rows = await ask(wanted, partsOf)
  const found = listOf(rows).filter((id) => !items.has(id))
  wanted = listOf((await ask(found, kindsOf)).filter(({ kind }) => EVENT_KINDS.includes(kind!)))
  await addItems(wanted)
  for (const { item, whole } of rows) if (items.has(item!)) items.get(whole!)!.parts.add(item!)
  console.log(`${rows.length} parts, ${wanted.length} new events`)
}

const ids = [...items.values()].filter(({ title }) => title).map(({ id }) => id)
for (const [property, id] of [['start', 'P580'], ['end', 'P582'], ['at', 'P585']] as const) {
  for (const { item, time, precision, calendar } of await ask(ids, datesOf(id)))
    items.get(item!)!.dates.push({ property, when: whenOf(time!, Number(precision), calendar === 'Q1985786') })
}
const places = await ask(ids, placesOf)
const countries = await ask(ids, countriesOf)
const names = await ask([...wars], namesOf)
for (const { item, place } of places) {
  const [, lng, lat] = /^Point\((\S+) (\S+)\)$/.exec(place!) ?? []
  if (lng) items.get(item!)!.place ??= [Number(Number(lng).toFixed(2)), Number(Number(lat).toFixed(2))]
}
for (const { item, country } of countries) items.get(item!)!.countries.push(country!)
for (const { item, name } of names) items.get(item!)!.names.push(name!)

const topology: TerritoryTopology = JSON.parse(await readFile(TERRITORIES, 'utf8'))
const onMap = new Set(topology.objects.territories.geometries.flatMap(({ properties }) => properties.wikidata ?? []))
const result = toWars(items, wars, onMap)
await writeFile('public/data/wars.json', JSON.stringify(result.wars))
await writeFile('public/data/war-events.json', JSON.stringify(result.events))
console.log(`${result.wars.length} wars with years, ${result.events.events.length} events`)
