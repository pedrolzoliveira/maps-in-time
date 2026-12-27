import * as h5wasm from 'h5wasm/node'

/** Opens HYDE's grid of population counts. data/README.md says where to get it. */
export async function openHyde(path = 'data/raw/population.nc') {
  await h5wasm.ready
  const file = new h5wasm.File(path, 'r')
  const grid = file.get('population') as h5wasm.Dataset
  const days = (file.get('time') as h5wasm.Dataset).value as Float32Array
  return {
    // The file counts days from 1 May of the year 1, in years of 365 days. Its year 0 is the year 1 here.
    years: Array.from(days, (day) => Math.round(day / 365) + 1 || 1),
    /** The people in each cell, by the position of the year. Cells at sea are negative. */
    read: (step: number) => grid.slice([[step, step + 1], [], []]) as Float32Array,
    close: () => file.close(),
  }
}
