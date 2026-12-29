import { inflateSync } from 'node:zlib'

/** Reads the pixels of a picture with 8 bits for each of red, green, blue and transparency. */
export function decodePng(png: Buffer): { width: number; height: number; pixels: Buffer } {
  let header: Buffer | undefined
  const parts: Buffer[] = []
  for (let at = 8; at < png.length; ) {
    const length = png.readUInt32BE(at)
    const type = png.toString('latin1', at + 4, at + 8)
    const body = png.subarray(at + 8, at + 8 + length)
    if (type === 'IHDR') header = body
    if (type === 'IDAT') parts.push(body)
    at += length + 12
  }
  // 8 bits, colors with transparency, not interlaced.
  if (!header || header[8] !== 8 || header[9] !== 6 || header[12] !== 0) throw new Error('This kind of PNG is not supported')
  const [width, height] = [header.readUInt32BE(0), header.readUInt32BE(4)]
  const rows = inflateSync(Buffer.concat(parts))
  const stride = width * 4
  const pixels = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = rows[y * (stride + 1)]
    const from = y * (stride + 1) + 1
    const to = y * stride
    for (let x = 0; x < stride; x++) {
      const left = x < 4 ? 0 : pixels[to + x - 4]
      const up = y ? pixels[to + x - stride] : 0
      const corner = x < 4 || !y ? 0 : pixels[to + x - stride - 4]
      pixels[to + x] = rows[from + x] + guess(filter, left, up, corner)
    }
  }
  return { width, height, pixels }
}

/** What a byte is expected to be from those around it. The picture only stores the difference. */
function guess(filter: number, left: number, up: number, corner: number): number {
  if (filter === 0) return 0
  if (filter === 1) return left
  if (filter === 2) return up
  if (filter === 3) return (left + up) >> 1
  if (filter !== 4) throw new Error(`Unknown PNG filter ${filter}`)
  const [a, b, c] = [Math.abs(up - corner), Math.abs(left - corner), Math.abs(left + up - 2 * corner)]
  return a <= b && a <= c ? left : b <= c ? up : corner
}
