// Generates the mountain of the «Skigebiet Chestehouz» (hero + Pistenplan).
//
//   node scripts/terrain/generate.mjs [--preview out.pgm]
//
// Ridged noise shaped around a few peaks, then droplet erosion for believable gullies, then a
// baked horizon map (how high the sun must stand before a spot is lit) and ambient occlusion.
// The result is written to src/assets/terrain/skigebiet.bin (deflated, ~140 kB). The site only
// reads that file – run this script again only if you want a different mountain.
//
// Layout before deflate: Uint16 heights, delta-coded per row and split into high/low byte planes
// (SIZE²·2 bytes), then Uint8 horizon (HALF²), then Uint8 occlusion (HALF²).

import { deflateRawSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { HALF, PEAKS, SIZE, SUN_AZIMUTH } from '../../src/terrain/constants.js'

const WORK = 640 // erosion runs at a higher resolution, then gets filtered down
const HEIGHT_SCALE = 0.62 // world height of the summit (the map is 2 × 2 world units)

/* --- random + noise --------------------------------------------------------------------- */

function mulberry(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const random = mulberry(2023)

const perm = new Uint8Array(512)
{
  const p = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[p[i], p[j]] = [p[j], p[i]]
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]
}
const GRAD = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2
  return [Math.cos(a), Math.sin(a)]
})
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10)
const lerp = (a, b, t) => a + (b - a) * t
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

function noise(x, y) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const g = (ix, iy, fx, fy) => {
    const v = GRAD[perm[(perm[ix & 255] + iy) & 255] & 15]
    return v[0] * fx + v[1] * fy
  }
  const u = fade(xf)
  const v = fade(yf)
  return (
    1.5 *
    lerp(
      lerp(g(xi, yi, xf, yf), g(xi + 1, yi, xf - 1, yf), u),
      lerp(g(xi, yi + 1, xf, yf - 1), g(xi + 1, yi + 1, xf - 1, yf - 1), u),
      v,
    )
  )
}

function fbm(x, y, octaves) {
  let sum = 0
  let amp = 0.5
  for (let i = 0; i < octaves; i++) {
    sum += noise(x, y) * amp
    x = x * 2.03 + 17.1
    y = y * 2.03 + 9.7
    amp *= 0.5
  }
  return sum
}

function ridged(x, y, octaves) {
  let sum = 0
  let amp = 0.55
  let weight = 1
  for (let i = 0; i < octaves; i++) {
    let n = 1 - Math.abs(noise(x, y))
    n = n * n * weight
    weight = clamp(n * 1.7, 0, 1)
    sum += n * amp
    x = x * 2.07 + 31.3
    y = y * 2.07 + 11.9
    amp *= 0.5
  }
  return sum
}

/* --- base shape ------------------------------------------------------------------------- */

function smoothMax(a, b, k) {
  const h = clamp(0.5 + (0.5 * (a - b)) / k, 0, 1)
  return lerp(b, a, h) + k * h * (1 - h)
}

function baseHeight(x, z) {
  const wx = x + 0.07 * fbm(x * 1.9 + 4.2, z * 1.9 + 1.3, 3)
  const wz = z + 0.07 * fbm(x * 1.9 - 7.7, z * 1.9 + 8.1, 3)
  let env = 0
  for (const p of PEAKS) {
    const dx = wx - p.x
    const dz = wz - p.z
    const angle = Math.atan2(dz, dx)
    const arms = 1 + p.arms * Math.cos(p.sides * angle + p.phase)
    const cone = Math.max(0, 1 - (Math.hypot(dx, dz) * arms) / p.radius)
    env = smoothMax(env, p.height * (0.3 * cone + 0.7 * Math.pow(cone, 1.75)), 0.05)
  }
  const r = ridged(wx * 2.7 + 3.1, wz * 2.7 + 6.4, 6)
  let h = env * (0.66 + 0.5 * r) + env * 0.1 * fbm(wx * 7, wz * 7, 4)
  // the Gäu: flat, with the gentlest of bumps
  h += 0.012 * (fbm(x * 3 + 2, z * 3, 3) + 0.4)
  // fade towards the edges of the map so the border never shows a cliff
  const edge = Math.max(Math.abs(x), z < 0 ? Math.abs(z) : 0)
  h *= 1 - 0.55 * smoothstep(0.8, 1, edge)
  return Math.max(h, 0)
}

/* --- droplet erosion (after Hans Theobald Beyer) ---------------------------------------- */

function erode(map, size, drops) {
  const inertia = 0.06
  const capacityFactor = 5
  const minCapacity = 0.0008
  const depositSpeed = 0.28
  const erodeSpeed = 0.28
  const evaporate = 0.015
  const gravity = 5
  const radius = 3
  const brush = []
  let total = 0
  for (let dy = -radius; dy <= radius; dy++)
    for (let dx = -radius; dx <= radius; dx++) {
      const d = Math.hypot(dx, dy)
      if (d < radius) {
        brush.push([dx, dy, radius - d])
        total += radius - d
      }
    }
  for (const b of brush) b[2] /= total

  for (let i = 0; i < drops; i++) {
    let x = random() * (size - 1)
    let y = random() * (size - 1)
    let dirX = 0
    let dirY = 0
    let speed = 1
    let water = 1
    let sediment = 0
    for (let step = 0; step < 64; step++) {
      const cx = Math.floor(x)
      const cy = Math.floor(y)
      const u = x - cx
      const v = y - cy
      const idx = cy * size + cx
      const nw = map[idx]
      const ne = map[idx + 1]
      const sw = map[idx + size]
      const se = map[idx + size + 1]
      const gx = (ne - nw) * (1 - v) + (se - sw) * v
      const gy = (sw - nw) * (1 - u) + (se - ne) * u
      const h = lerp(lerp(nw, ne, u), lerp(sw, se, u), v)
      dirX = dirX * inertia - gx * (1 - inertia)
      dirY = dirY * inertia - gy * (1 - inertia)
      const len = Math.hypot(dirX, dirY)
      if (len < 1e-9) break
      dirX /= len
      dirY /= len
      x += dirX
      y += dirY
      if (x < 1 || x >= size - 2 || y < 1 || y >= size - 2) break
      const nx = Math.floor(x)
      const ny = Math.floor(y)
      const nu = x - nx
      const nv = y - ny
      const ni = ny * size + nx
      const nh = lerp(
        lerp(map[ni], map[ni + 1], nu),
        lerp(map[ni + size], map[ni + size + 1], nu),
        nv,
      )
      const dh = nh - h
      const capacity = Math.max(-dh * speed * water * capacityFactor, minCapacity)
      if (sediment > capacity || dh > 0) {
        const amount = dh > 0 ? Math.min(dh, sediment) : (sediment - capacity) * depositSpeed
        sediment -= amount
        map[idx] += amount * (1 - u) * (1 - v)
        map[idx + 1] += amount * u * (1 - v)
        map[idx + size] += amount * (1 - u) * v
        map[idx + size + 1] += amount * u * v
      } else {
        const amount = Math.min((capacity - sediment) * erodeSpeed, -dh)
        for (const [bx, by, w] of brush) {
          const px = cx + bx
          const py = cy + by
          if (px < 0 || py < 0 || px >= size || py >= size) continue
          const at = py * size + px
          const taken = Math.min(map[at], amount * w)
          map[at] -= taken
          sediment += taken
        }
      }
      speed = Math.sqrt(Math.max(0, speed * speed - dh * gravity))
      water *= 1 - evaporate
    }
  }
}

function blur(map, size, passes, amountAt) {
  for (let p = 0; p < passes; p++) {
    const src = Float32Array.from(map)
    for (let y = 1; y < size - 1; y++)
      for (let x = 1; x < size - 1; x++) {
        const i = y * size + x
        const mean =
          (src[i - 1] + src[i + 1] + src[i - size] + src[i + size]) * 0.166 +
          (src[i - size - 1] + src[i - size + 1] + src[i + size - 1] + src[i + size + 1]) * 0.084
        map[i] = lerp(src[i], mean, amountAt(src[i]))
      }
  }
}

function sampler(map, size) {
  return (x, z) => {
    const fx = clamp(((x + 1) / 2) * (size - 1), 0, size - 1.001)
    const fz = clamp(((z + 1) / 2) * (size - 1), 0, size - 1.001)
    const ix = Math.floor(fx)
    const iz = Math.floor(fz)
    const u = fx - ix
    const v = fz - iz
    const i = iz * size + ix
    return lerp(lerp(map[i], map[i + 1], u), lerp(map[i + size], map[i + size + 1], u), v)
  }
}

/* --- run -------------------------------------------------------------------------------- */

console.time('terrain')
const work = new Float32Array(WORK * WORK)
for (let j = 0; j < WORK; j++)
  for (let i = 0; i < WORK; i++)
    work[j * WORK + i] = baseHeight((i / (WORK - 1)) * 2 - 1, (j / (WORK - 1)) * 2 - 1)
erode(work, WORK, 340_000)
// powder smooths the low ground more than the rocky top
blur(work, WORK, 4, (h) => lerp(0.95, 0.35, smoothstep(0.08, 0.7, h)))

let max = 0
for (const v of work) max = Math.max(max, v)
for (let i = 0; i < work.length; i++) work[i] /= max

const at = sampler(work, WORK)
const heights = new Float32Array(SIZE * SIZE)
for (let j = 0; j < SIZE; j++)
  for (let i = 0; i < SIZE; i++)
    heights[j * SIZE + i] = at((i / (SIZE - 1)) * 2 - 1, (j / (SIZE - 1)) * 2 - 1)

const h = sampler(heights, SIZE)
const horizon = new Uint8Array(HALF * HALF)
const occlusion = new Uint8Array(HALF * HALF)
const sunX = Math.cos(SUN_AZIMUTH)
const sunZ = Math.sin(SUN_AZIMUTH)
for (let j = 0; j < HALF; j++)
  for (let i = 0; i < HALF; i++) {
    const x = (i / (HALF - 1)) * 2 - 1
    const z = (j / (HALF - 1)) * 2 - 1
    const y = h(x, z) * HEIGHT_SCALE
    const rise = (dx, dz, dist, stepSize) => {
      let best = 0
      for (let d = stepSize; d < dist; d += stepSize) {
        const px = x + dx * d
        const pz = z + dz * d
        if (Math.abs(px) > 1 || Math.abs(pz) > 1) break
        best = Math.max(best, (h(px, pz) * HEIGHT_SCALE - y) / d)
      }
      return Math.atan(best)
    }
    // horizon angle towards the sun, 0…90° → 0…255
    horizon[j * HALF + i] = Math.round((rise(sunX, sunZ, 1.6, 0.0125) / (Math.PI / 2)) * 255)
    let open = 0
    for (let a = 0; a < 12; a++) {
      const t = (a / 12) * Math.PI * 2
      open += 1 - Math.sin(rise(Math.cos(t), Math.sin(t), 0.22, 0.014))
    }
    occlusion[j * HALF + i] = Math.round((open / 12) * 255)
  }

const raw = new Uint8Array(SIZE * SIZE * 2 + HALF * HALF * 2)
for (let j = 0; j < SIZE; j++) {
  let previous = 0
  for (let i = 0; i < SIZE; i++) {
    const index = j * SIZE + i
    const value = Math.round(clamp(heights[index], 0, 1) * 65535) & 0xfffe // fewer bits show as steps in low sun
    // zigzag the difference to the left neighbour, so small slopes stay small numbers
    const delta = (value - previous) >> 1
    previous = value
    const zigzag = delta >= 0 ? delta * 2 : -delta * 2 - 1
    raw[index] = zigzag >> 8
    raw[SIZE * SIZE + index] = zigzag & 255
  }
}
raw.set(horizon, SIZE * SIZE * 2)
raw.set(occlusion, SIZE * SIZE * 2 + HALF * HALF)
const packed = deflateRawSync(raw, { level: 9 })
const target = fileURLToPath(new URL('../../src/assets/terrain/skigebiet.bin', import.meta.url))
writeFileSync(target, packed)
console.timeEnd('terrain')
console.log(`${(packed.length / 1024).toFixed(0)} kB → ${target}`)

const flag = process.argv.indexOf('--preview')
if (flag > 0) {
  // top-down hillshade with contour lines, handy for placing runs
  const px = 960
  const out = Buffer.alloc(px * px)
  for (let j = 0; j < px; j++)
    for (let i = 0; i < px; i++) {
      const x = (i / px) * 2 - 1
      const z = (j / px) * 2 - 1
      const e = 0.004
      const dx = (h(x + e, z) - h(x - e, z)) / (2 * e)
      const dz = (h(x, z + e) - h(x, z - e)) / (2 * e)
      const len = Math.hypot(dx * 0.62, 1, dz * 0.62)
      const shade = (-dx * 0.62 * sunX - dz * 0.62 * sunZ + 1) / len / Math.SQRT2
      const line = (h(x, z) * 18) % 1 < 0.035 && h(x, z) > 0.02 ? 0.55 : 1
      out[j * px + i] = clamp(Math.round((60 + 180 * shade) * line), 0, 255)
    }
  writeFileSync(process.argv[flag + 1], Buffer.concat([Buffer.from(`P5 ${px} ${px} 255\n`), out]))
}
