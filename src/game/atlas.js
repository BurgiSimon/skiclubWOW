// Draws every sprite once into a sheet at screen resolution. From then on a tree is one drawImage.
// relight() tints the sheets for the current light: colours, silhouettes for the shadows, relief.

import { SPRITES } from './art.js'
import { css, mix } from './light.js'
import { createRng } from './rng.js'

const PAD = 2
const RELIEF = ['drift', 'mogul']

function sheet(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.ceil(width))
  canvas.height = Math.max(1, Math.ceil(height))
  return { canvas, ctx: canvas.getContext('2d') }
}

/** The groomed snow: fine grooves, seams between two passes of the groomer, a few crumbs. */
export const TILE = { half: 400, height: 320 }

function drawCorduroy(scale) {
  const { canvas, ctx } = sheet(TILE.half * 2 * scale, TILE.height * scale)
  ctx.scale(scale, scale)
  const rng = createRng(77)
  ctx.fillStyle = '#fff'
  ctx.globalAlpha = 0.62
  for (let x = 3; x < TILE.half * 2; x += 7) ctx.fillRect(x, 0, 2.2, TILE.height)
  ctx.globalAlpha = 1
  for (let x = 40; x < TILE.half * 2; x += 104) {
    ctx.clearRect(x - 5, 0, 12, TILE.height)
    ctx.fillRect(x - 3.4, 0, 2, TILE.height)
    ctx.fillRect(x + 2.6, 0, 1.2, TILE.height)
  }
  // crumbs and old ski tracks, so that you can see how fast you are
  ctx.lineCap = 'round'
  for (let i = 0; i < 70; i++) {
    const x = rng.range(4, TILE.half * 2 - 4)
    const y = rng.range(6, TILE.height - 6)
    const r = rng.range(1.6, 4)
    ctx.globalCompositeOperation = 'destination-out'
    ctx.beginPath()
    ctx.ellipse(x, y - r * 0.5, r * 2.2, r * 1.3, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalCompositeOperation = 'source-over'
    ctx.beginPath()
    ctx.ellipse(x + 1, y + r * 0.4, r * 1.7, r * 0.7, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  return { canvas, ctx }
}

export function createAtlas(scale) {
  const names = Object.keys(SPRITES)
  const frames = {}
  // Shelf packing, tallest first
  const boxes = names
    .map((name) => {
      const [l, t, r, b] = SPRITES[name].bounds
      return { name, l, t, w: r - l, h: b - t }
    })
    .sort((a, b) => b.h - a.h)
  const limit = Math.min(2048, 1150 * scale)
  let x = PAD
  let y = PAD
  let shelf = 0
  for (const box of boxes) {
    const sw = Math.ceil(box.w * scale)
    const sh = Math.ceil(box.h * scale)
    if (x + sw + PAD > limit) {
      x = PAD
      y += shelf + PAD
      shelf = 0
    }
    frames[box.name] = { ...box, sx: x, sy: y, sw, sh, w: sw / scale, h: sh / scale }
    x += sw + PAD
    shelf = Math.max(shelf, sh)
  }
  const height = y + shelf + PAD

  const base = sheet(limit, height)
  const lights = sheet(limit, height)
  const colour = sheet(limit, height)
  const shadow = sheet(limit, height)
  const paint = (target, name, method) => {
    const f = frames[name]
    const { ctx } = target
    ctx.save()
    ctx.setTransform(scale, 0, 0, scale, f.sx - f.l * scale, f.sy - f.t * scale)
    ctx.lineJoin = 'round'
    SPRITES[name][method](ctx)
    ctx.restore()
  }
  for (const name of names) {
    if (!RELIEF.includes(name)) paint(base, name, 'draw')
    if (SPRITES[name].lights) paint(lights, name, 'lights')
  }

  const reliefHeight = Math.ceil(50 * scale)
  const relief = sheet(260 * scale, reliefHeight)
  const reliefMask = sheet(260 * scale, reliefHeight)
  let rx = 1
  for (const name of RELIEF) {
    const f = frames[name]
    f.sx = rx
    f.sy = 1
    rx += f.sw + 3
    paint(reliefMask, name, 'draw')
  }

  const grooveMask = drawCorduroy(scale)
  const groove = sheet(grooveMask.canvas.width, grooveMask.canvas.height)

  /** One colour for everything that is opaque in `mask`. */
  const silhouette = (target, mask, rgb) => {
    const { ctx, canvas } = target
    ctx.globalCompositeOperation = 'copy'
    ctx.drawImage(mask.canvas, 0, 0)
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = css(rgb)
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }

  return {
    scale,
    frames,
    colour: colour.canvas,
    shadow: shadow.canvas,
    relief: relief.canvas,
    groove: groove.canvas,
    /** Three steps (0 colours, 1 shadows, 2 snow), so that no single frame has to do it all. */
    relight(light, part) {
      if (part === 0) {
        const { ctx, canvas } = colour
        ctx.globalCompositeOperation = 'copy'
        ctx.drawImage(base.canvas, 0, 0)
        ctx.globalCompositeOperation = 'multiply'
        ctx.fillStyle = css(light.tint)
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.globalCompositeOperation = 'destination-in'
        ctx.drawImage(base.canvas, 0, 0)
        if (light.lamps > 0) {
          ctx.globalCompositeOperation = 'source-over'
          ctx.globalAlpha = light.lamps
          ctx.drawImage(lights.canvas, 0, 0)
          ctx.globalAlpha = 1
        }
      } else if (part === 1) {
        silhouette(shadow, base, light.shadow)
      } else {
        silhouette(relief, reliefMask, light.relief)
        // moguls are dents, not drifts: they take the colour of the shade
        relief.ctx.globalCompositeOperation = 'source-atop'
        relief.ctx.fillStyle = css(mix(light.piste, light.shadow, 0.62))
        relief.ctx.fillRect(frames.mogul.sx - 1, 0, frames.mogul.sw + 3, reliefHeight)
        silhouette(groove, grooveMask, light.groove)
      }
    },
  }
}

/** Soft round light and a headlight cone for the last part of the run. */
export function createGlow() {
  const size = 256
  const round = sheet(size, size)
  const gradient = round.ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  gradient.addColorStop(0, 'rgb(255 226 160 / 0.95)')
  gradient.addColorStop(0.22, 'rgb(255 205 125 / 0.6)')
  gradient.addColorStop(0.55, 'rgb(255 184 100 / 0.2)')
  gradient.addColorStop(1, 'rgb(255 170 90 / 0)')
  round.ctx.fillStyle = gradient
  round.ctx.fillRect(0, 0, size, size)

  // The beam points down, its source is the middle of the upper edge
  const beam = sheet(size, size)
  const { ctx } = beam
  const long = ctx.createRadialGradient(128, 0, 6, 128, 0, 250)
  long.addColorStop(0, 'rgb(255 240 205 / 0.85)')
  long.addColorStop(0.45, 'rgb(255 232 190 / 0.34)')
  long.addColorStop(1, 'rgb(255 226 180 / 0)')
  ctx.fillStyle = long
  ctx.beginPath()
  ctx.moveTo(118, 0)
  ctx.lineTo(138, 0)
  ctx.lineTo(216, 256)
  ctx.lineTo(40, 256)
  ctx.fill()
  return { round: round.canvas, beam: beam.canvas }
}
