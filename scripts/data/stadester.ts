import { readdir, readFile } from 'node:fs/promises'
import { decodePng } from './pngread.ts'

const NAME = /^stadester_population_(-?\d+)\.png$/

/** Opens Stadestér's pictures, where each pixel is the number of people in a cell. data/README.md says where to get them. */
export async function openStadester(folder = 'data/raw/stadester') {
  const files = (await readdir(folder))
    .map((file) => ({ file, year: Number(NAME.exec(file)?.[1] ?? NaN) }))
    .filter(({ year }) => !Number.isNaN(year))
    .sort((a, b) => a.year - b.year)
  const last = files.at(-1)!.year
  // Since 1950 the round decades don't line up with the years between them, so only the decades and the last year are used.
  const used = files.filter(({ year }) => year <= 1950 || year % 10 === 0 || year === last)
  return {
    // Its year 0 is the year 1 here, as in HYDE.
    years: used.map(({ year }) => year || 1),
    /** The people in each cell, by the position of the year. */
    async read(step: number) {
      const { pixels } = decodePng(await readFile(`${folder}/${used[step].file}`))
      // The four channels are one number, the highest part first.
      return Float32Array.from({ length: pixels.length / 4 }, (_, i) => pixels.readUInt32BE(i * 4))
    },
    close: () => {},
  }
}
