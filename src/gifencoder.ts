import { GIFEncoder, quantize } from 'gifenc/dist/gifenc.esm.js'

export type Color = [red: number, green: number, blue: number]

/** A GIF has up to 256 colors, and one of them stands for pixels that stay as they were. */
const MOST_COLORS = 255

const keyOf = (red: number, green: number, blue: number) => ((red >> 3) << 11) | ((green >> 2) << 5) | (blue >> 3)

/** Keeps the main colors as they are, and picks the rest from sample pixels, for the soft edges between them. */
export function pickColors(main: Color[], samples: Uint8Array): Color[] {
  const colors = new Map(main.map((color) => [color.join(), color]))
  for (const [red, green, blue] of quantize(samples, MOST_COLORS - colors.size, { format: 'rgb565' }))
    colors.set([red, green, blue].join(), [red, green, blue])
  return [...colors.values()]
}

/** Makes a GIF from pictures with four bytes per pixel. */
export function createEncoder(width: number, height: number, main: Color[], samples: Uint8Array) {
  const palette = pickColors(main, samples)
  const same = palette.length
  const gif = GIFEncoder()
  /** The closest color to each of 65,536, found when it is first needed. */
  const closest = new Int16Array(1 << 16).fill(-1)
  palette.slice(0, main.length).forEach((color, i) => (closest[keyOf(...color)] = i))

  function find(red: number, green: number, blue: number) {
    let [best, least] = [0, Infinity]
    palette.forEach(([r, g, b], i) => {
      const distance = (r - red) ** 2 + (g - green) ** 2 + (b - blue) ** 2
      if (distance < least) [best, least] = [i, distance]
    })
    return best
  }

  let shown: Uint8Array | undefined
  return {
    add(pixels: Uint8ClampedArray, delay: number) {
      const colors = new Uint8Array(width * height)
      const changes = new Uint8Array(width * height)
      for (let i = 0, at = 0; i < colors.length; i++, at += 4) {
        const key = keyOf(pixels[at], pixels[at + 1], pixels[at + 2])
        if (closest[key] < 0) closest[key] = find(pixels[at], pixels[at + 1], pixels[at + 2])
        colors[i] = closest[key]
        // Long runs of the same color take little room.
        changes[i] = shown && shown[i] === colors[i] ? same : colors[i]
      }
      gif.writeFrame(changes, width, height, {
        delay,
        transparent: Boolean(shown),
        transparentIndex: same,
        dispose: 1,
        // The first picture brings the colors of all of them.
        ...(!shown && { palette: [...palette, [0, 0, 0] as Color] }),
      })
      shown = colors
    },
    finish() {
      gif.finish()
      return gif.bytes()
    },
  }
}
