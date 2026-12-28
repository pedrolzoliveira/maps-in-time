import { packedColors, type Scale } from './heat.ts'

/** Where people lived in a year. Each pixel has a level from 1, or 0 for land with nobody and the sea. */
export interface HeatPicture {
  width: number
  height: number
  levels: Uint8Array
}

export async function loadHeat(url: string): Promise<HeatPicture> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} failed to load: ${response.status}`)
  const bitmap = await createImageBitmap(await response.blob())
  const { width, height } = bitmap
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.drawImage(bitmap, 0, 0)
  bitmap.close()
  // The pictures are gray, and as bright as the level.
  const { data } = context.getImageData(0, 0, width, height)
  return { width, height, levels: Uint8Array.from({ length: width * height }, (_, i) => data[i * 4]) }
}

/** Gives the levels their colors on a scale. */
export function colorHeat({ width, height, levels }: HeatPicture, scale: Scale): ImageData {
  const image = new ImageData(width, height)
  const pixels = new Uint32Array(image.data.buffer)
  const colors = packedColors(scale)
  const strongest = colors.length - 1
  levels.forEach((level, i) => {
    if (level > scale.from) pixels[i] = colors[Math.min(strongest, level - scale.from)]
  })
  return image
}
