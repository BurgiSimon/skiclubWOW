// Small drawing helpers shared by the footer's night scene.

/** Seeded random numbers: the village looks the same on every visit and after every resize. */
export function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** `#rrggbb` + alpha → rgba() */
export const tint = (hex, alpha) => `rgba(${channels(hex).join(',')},${alpha})`

export function mix(a, b, t) {
  const from = channels(a)
  const to = channels(b)
  return `rgb(${from.map((c, i) => Math.round(c + (to[i] - c) * t)).join(',')})`
}

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
export const smooth = (t) => t * t * (3 - 2 * t)

/** Closed polygon from a flat list of [x, y] points. */
export function poly(ctx, points, fill) {
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
}

export function line(ctx, points, stroke, width) {
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.strokeStyle = stroke
  ctx.lineWidth = width
  ctx.stroke()
}

export function vertical(ctx, y0, y1, stops) {
  const gradient = ctx.createLinearGradient(0, y0, 0, y1)
  for (const [at, colour] of stops) gradient.addColorStop(at, colour)
  return gradient
}

export function radial(ctx, x, y, r, stops) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r)
  for (const [at, colour] of stops) gradient.addColorStop(at, colour)
  return gradient
}

/** A soft light on its own little canvas, so nothing has to blur while animating. */
export function glowSprite(size, stops) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = radial(ctx, size / 2, size / 2, size / 2, stops)
  ctx.fillRect(0, 0, size, size)
  return canvas
}

/** Printed-paper grain over everything that is already on the canvas. */
export function grain(ctx, width, height, random, strength, offsetY = 0) {
  const size = 160
  const tile = document.createElement('canvas')
  tile.width = tile.height = size
  const c = tile.getContext('2d')
  const image = c.createImageData(size, size)
  for (let i = 0; i < image.data.length; i += 4) {
    const v = random() > 0.5 ? 255 : 0
    image.data[i] = image.data[i + 1] = image.data[i + 2] = v
    image.data[i + 3] = random() ** 2 * 255 * strength
  }
  c.putImageData(image, 0, 0)
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalCompositeOperation = 'soft-light'
  ctx.fillStyle = ctx.createPattern(tile, 'repeat')
  ctx.translate(0, -offsetY)
  ctx.fillRect(0, offsetY, width, height)
  ctx.restore()
}
