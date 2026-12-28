// The main file of the package has no named exports in Node, which runs the tests.
declare module 'gifenc/dist/gifenc.esm.js' {
  type Color = [red: number, green: number, blue: number]
  interface FrameOptions {
    palette?: Color[]
    /** In milliseconds. */
    delay?: number
    transparent?: boolean
    transparentIndex?: number
    /** 1 keeps the picture under the next one. */
    dispose?: number
  }
  export function GIFEncoder(): {
    writeFrame(pixels: Uint8Array, width: number, height: number, options: FrameOptions): void
    finish(): void
    bytes(): Uint8Array<ArrayBuffer>
  }
  export function quantize(pixels: Uint8Array, count: number, options?: { format: 'rgb565' }): Color[]
}
