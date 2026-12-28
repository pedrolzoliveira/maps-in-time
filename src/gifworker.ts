import { type Color, createEncoder } from './gifencoder.ts'

/** What the page sends, in this order: the start, each picture, and the end. Each gets one answer. */
export type ToWorker =
  | { type: 'start'; width: number; height: number; colors: Color[]; samples: Uint8Array }
  | { type: 'picture'; pixels: Uint8ClampedArray; delay: number }
  | { type: 'finish' }

let encoder: ReturnType<typeof createEncoder>
addEventListener('message', ({ data }: MessageEvent<ToWorker>) => {
  if (data.type === 'start') encoder = createEncoder(data.width, data.height, data.colors, data.samples)
  if (data.type === 'picture') encoder.add(data.pixels, data.delay)
  postMessage(data.type === 'finish' ? encoder.finish() : undefined)
})
