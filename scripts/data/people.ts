import { ESTIMATES, SOURCES } from '../../src/estimates.ts'
import { openHyde } from './hyde.ts'
import { openStadester } from './stadester.ts'

/** How to read the grid of each source. */
const OPEN = { hyde: openHyde, stadester: openStadester }

/** Opens the sources named on the command line, or all of them, one after the other. */
export async function* openSources() {
  const chosen = process.argv.slice(2)
  const unknown = chosen.find((name) => !SOURCES.some((id) => id === name))
  if (unknown) throw new Error(`${unknown} is not one of ${SOURCES.join(', ')}`)
  for (const id of SOURCES) {
    if (chosen.length && !chosen.includes(id)) continue
    const grid = await OPEN[id]()
    yield { ...grid, name: ESTIMATES[id].name, folder: `public/data/${ESTIMATES[id].folder}` }
    grid.close()
  }
}
