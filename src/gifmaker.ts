import { type createPicture } from './gifpicture.ts'
import type { ToWorker } from './gifworker.ts'
import { gifDelays } from './gifyears.ts'

/** Pictures to pick the colors from, and how many of their pixels to skip between two samples. */
const [SAMPLES, APART] = [6, 5]

/** Draws every year and makes them into a GIF, in this browser. Nothing is sent anywhere. */
export async function makeGif(
  { canvas: { width, height }, colors, draw }: ReturnType<typeof createPicture>,
  years: number[],
  onProgress: (done: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  const worker = new Worker(new URL('./gifworker.ts', import.meta.url), { type: 'module' })
  const ask = (message: ToWorker, transfer: Transferable[] = []) =>
    new Promise<Uint8Array<ArrayBuffer> | undefined>((resolve, reject) => {
      worker.onmessage = ({ data }) => resolve(data)
      worker.onerror = ({ message }) => reject(new Error(message || 'The GIF worker failed'))
      worker.postMessage(message, transfer)
    })
  try {
    const picked = [...new Set(Array.from({ length: SAMPLES }, (_, i) => years[Math.round((i * (years.length - 1)) / (SAMPLES - 1))]))]
    const each = Math.floor((width * height) / APART)
    const samples = new Uint8Array(each * picked.length * 4)
    for (const [i, year] of picked.entries()) {
      const pixels = new Uint32Array((await draw(year)).buffer)
      signal.throwIfAborted()
      new Uint32Array(samples.buffer, i * each * 4, each).forEach((_, at, part) => (part[at] = pixels[at * APART]))
    }
    await ask({ type: 'start', width, height, colors, samples }, [samples.buffer])
    const delays = gifDelays(years.length)
    for (const [i, year] of years.entries()) {
      const pixels = await draw(year)
      // The worker finishes each picture before the next, so that they don't pile up in memory.
      await ask({ type: 'picture', pixels, delay: delays[i] }, [pixels.buffer])
      signal.throwIfAborted()
      onProgress(i + 1)
    }
    return new Blob([(await ask({ type: 'finish' }))!], { type: 'image/gif' })
  } finally {
    worker.terminate()
  }
}
