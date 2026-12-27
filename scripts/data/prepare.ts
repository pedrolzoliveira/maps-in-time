import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import mapshaper from 'mapshaper'
import { feature } from 'topojson-client'
import { OCCUPATIONS } from '../../data/control.ts'
import { CORRECTIONS } from '../../data/corrections.ts'
import { PALETTE } from '../../src/palette.ts'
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
const files = await mapshaper.applyCommands(
  '-i territories.json snap ' +
    '-simplify visvalingam weighted interval=2km keep-shapes ' +
    '-o out.json format=topojson quantization=100000',
  { 'territories.json': JSON.stringify(territories) },
)
const topology = JSON.parse(files['out.json'].toString())
const shapes: Shape[] = topology.objects.territories.geometries
const colors = assignColors(shapes, PALETTE.length)
for (const { properties } of shapes) properties.color = colors.get(colorKey(properties))
const { features } = feature(topology, topology.objects.territories) as unknown as typeof territories
await mkdir('public/data', { recursive: true })
await writeFile('public/data/disputes.geo.json', JSON.stringify(disputeOutlines(features)))

const occupied = await occupationOutlines(features, OCCUPATIONS)
for (const [index, spot] of await labelSpots(features, occupied)) shapes[index].properties.label = spot
const output = JSON.stringify(topology)
await writeFile(OUTPUT, output)

// The same border is often part of several outlines, and TopoJSON stores it once.
const shared = await mapshaper.applyCommands('-i occupied.json name=occupied -o out.json format=topojson quantization=100000', {
  'occupied.json': JSON.stringify(occupied),
})
await writeFile('public/data/occupied.topo.json', shared['out.json'])

const mb = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`
console.log(`${territories.features.length} territories written, ${composites} composites left out`)
console.log(`${OUTPUT}: ${mb(output.length)}, ${mb(gzipSync(output).length)} gzipped`)
console.log(`${occupied.features.length} occupied outlines written, ${mb(shared['out.json'].length)}`)
