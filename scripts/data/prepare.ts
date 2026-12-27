import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import mapshaper from 'mapshaper'
import { feature } from 'topojson-client'
import { CLAIMED_LANDS } from '../../data/claims.ts'
import { OCCUPATIONS } from '../../data/control.ts'
import { CORRECTIONS } from '../../data/corrections.ts'
import { NEW_PAGES, RECENT, SOURCE_ENDS } from '../../data/recent.ts'
import { PALETTE } from '../../src/palette.ts'
import { LAST_YEAR } from '../../src/timeline.ts'
import { claimOutlines } from './claims.ts'
import { assignColors, colorKey, type Shape } from './colors.ts'
import { correct, labelSpots, occupationOutlines } from './control.ts'
import { disputeOutlines } from './disputes.ts'
import { transform } from './transform.ts'

const SOURCE = 'data/raw/cliopatria.geojson'
const OUTPUT = 'public/data/territories.topo.json'

if (!existsSync(SOURCE)) {
  console.error(`${SOURCE} is missing. See data/README.md for how to download it.`)
  process.exit(1)
}

const { territories, composites, rejected } = transform(JSON.parse(await readFile(SOURCE, 'utf8')))
if (rejected.length) {
  console.error('These rows could not be used:', rejected)
  process.exit(1)
}

territories.features = await correct(territories.features, CORRECTIONS)

// TopoJSON stores each shared border once, across neighbours and across years. That keeps
// neighbours aligned after simplifying and makes the file about four times smaller than GeoJSON.
async function simplify() {
  const files = await mapshaper.applyCommands(
    '-i territories.json snap ' +
      '-simplify visvalingam weighted interval=2km keep-shapes ' +
      '-o out.json format=topojson quantization=100000',
    { 'territories.json': JSON.stringify(territories) },
  )
  return JSON.parse(files['out.json'].toString())
}

// The colors come from the years of the source, so that adding a year doesn't change them all.
const colors = assignColors((await simplify()).objects.territories.geometries, PALETTE.length)

for (const { properties } of territories.features) if (properties.to === SOURCE_ENDS) properties.to = LAST_YEAR
territories.features = await correct(territories.features, RECENT)
for (const { name, from, ...page } of NEW_PAGES)
  for (const { properties } of territories.features) if (properties.name === name && properties.from >= from) Object.assign(properties, page)

const topology = await simplify()
const shapes: Shape[] = topology.objects.territories.geometries
for (const { properties } of shapes) properties.color = colors.get(colorKey(properties))
const { features } = feature(topology, topology.objects.territories) as unknown as typeof territories
await mkdir('public/data', { recursive: true })
await writeFile('public/data/disputes.geo.json', JSON.stringify(disputeOutlines(features)))

const occupied = await occupationOutlines(features, OCCUPATIONS)
for (const [index, spot] of await labelSpots(features, occupied)) shapes[index].properties.label = spot
const output = JSON.stringify(topology)
await writeFile(OUTPUT, output)

const claimed = await claimOutlines(features, CLAIMED_LANDS)

/** The same border is often part of several outlines, and TopoJSON stores it once. */
async function writeOutlines(name: string, outlines: unknown): Promise<number> {
  const files = await mapshaper.applyCommands(`-i ${name}.json name=${name} -o out.json format=topojson quantization=100000`, {
    [`${name}.json`]: JSON.stringify(outlines),
  })
  await writeFile(`public/data/${name}.topo.json`, files['out.json'])
  return files['out.json'].length
}
const occupiedSize = await writeOutlines('occupied', occupied)
const claimedSize = await writeOutlines('claims', claimed)

const mb = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`
console.log(`${territories.features.length} territories written, ${composites} composites left out`)
console.log(`${OUTPUT}: ${mb(output.length)}, ${mb(gzipSync(output).length)} gzipped`)
console.log(`${occupied.features.length} occupied outlines written, ${mb(occupiedSize)}`)
console.log(`${claimed.features.length} claimed outlines written, ${mb(claimedSize)}`)
