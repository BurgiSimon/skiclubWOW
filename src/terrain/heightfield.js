// Loads the pre-generated mountain (see scripts/terrain/generate.mjs) and answers height lookups.
import url from '@/assets/terrain/skigebiet.bin?url'
import { BOTTOM_M, HALF, HEIGHT_SCALE, SIZE, TOP_M } from './constants.js'

let pending = null

async function load() {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Gelände nicht geladen (${response.status})`)
  const stream = response.body.pipeThrough(new DecompressionStream('deflate-raw'))
  const raw = new Uint8Array(await new Response(stream).arrayBuffer())

  const count = SIZE * SIZE
  const heights = new Float32Array(count)
  for (let j = 0; j < SIZE; j++) {
    let value = 0
    for (let i = 0; i < SIZE; i++) {
      const index = j * SIZE + i
      const zigzag = (raw[index] << 8) | raw[count + index]
      value += (zigzag & 1 ? -((zigzag + 1) >> 1) : zigzag >> 1) << 1
      heights[index] = (value / 65535) * HEIGHT_SCALE
    }
  }
  const horizon = raw.subarray(count * 2, count * 2 + HALF * HALF)
  const occlusion = raw.subarray(count * 2 + HALF * HALF)
  return { heights, horizon, occlusion, heightAt: sampler(heights) }
}

function sampler(heights) {
  /** World height at map position x/z (both −1…1). */
  return (x, z) => {
    const fx = Math.min(Math.max(((x + 1) / 2) * (SIZE - 1), 0), SIZE - 1.001)
    const fz = Math.min(Math.max(((z + 1) / 2) * (SIZE - 1), 0), SIZE - 1.001)
    const ix = Math.floor(fx)
    const iz = Math.floor(fz)
    const u = fx - ix
    const v = fz - iz
    const i = iz * SIZE + ix
    const top = heights[i] + (heights[i + 1] - heights[i]) * u
    const bottom = heights[i + SIZE] + (heights[i + SIZE + 1] - heights[i + SIZE]) * u
    return top + (bottom - top) * v
  }
}

/** The mountain is only fetched once, however many canvases show it. */
export function loadHeightfield() {
  pending ??= load().catch((error) => {
    pending = null
    throw error
  })
  return pending
}

/** World height → metres above sea level. */
export const toMetres = (y) => Math.round(BOTTOM_M + (y / HEIGHT_SCALE) * (TOP_M - BOTTOM_M))
