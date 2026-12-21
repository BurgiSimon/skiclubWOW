// All drawings of the game as flat vector shapes. Units are world units, the origin is the point
// where a thing touches the snow. The light comes from the left, so the left side is bright.
// Each entry: [left, top, right, bottom] bounds, draw(ctx) and optionally lights(ctx) – the parts
// that glow after dark and must not be tinted.

import { BOOT_PATH, WORDMARK_PATH, WORDMARK_VIEWBOX } from '@/components/brand/brand-paths.js'
import { createRng } from './rng.js'
import { drawPerson } from './figure.js'

export const INK = '#12151c'
const SNOW = '#ffffff'
const SNOW_SHADE = '#c6d6f2'
export const PISTE = { blue: '#0a5fc8', red: '#e1231a', black: '#12151c', yellow: '#ffcf1a' }

export function poly(ctx, fill, ...points) {
  ctx.fillStyle = fill
  ctx.beginPath()
  for (let i = 0; i < points.length; i += 2) {
    if (i) ctx.lineTo(points[i], points[i + 1])
    else ctx.moveTo(points[0], points[1])
  }
  ctx.closePath()
  ctx.fill()
}

export function blob(ctx, fill, x, y, rx, ry = rx, rotation = 0) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2)
  ctx.fill()
}

function rounded(ctx, fill, x, y, w, h, r) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}

export function line(ctx, stroke, width, ...points) {
  ctx.strokeStyle = stroke
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
  ctx.stroke()
}

const boot = () => new Path2D(BOOT_PATH)
const wordmark = () => new Path2D(WORDMARK_PATH)

function drawBoot(ctx, x, y, size, fill) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 173, size / 173)
  ctx.translate(-5, -6)
  ctx.fillStyle = fill
  ctx.fill(boot())
  ctx.restore()
}

function drawWordmark(ctx, x, y, width, fill) {
  const [, , vw] = WORDMARK_VIEWBOX.split(' ').map(Number)
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(width / vw, width / vw)
  ctx.fillStyle = fill
  ctx.fill(wordmark(), 'evenodd')
  ctx.restore()
}

function label(ctx, text, x, y, size, fill, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px "Archivo Variable", Archivo, sans-serif`
  ctx.fillStyle = fill
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(text, x, y)
}

/* --- Trees and rocks ------------------------------------------------------ */

function fir(height, half, tiers, seed) {
  return {
    bounds: [-half - 4, -height - 6, half + 6, 8],
    draw(ctx) {
      const rng = createRng(seed)
      poly(ctx, '#5a3a35', -4, -14, 4, -14, 4, 2, -4, 2)
      poly(ctx, '#3a2632', 0, -14, 4, -14, 4, 2, 0, 2)
      const step = (height - 12) / (tiers + 0.55)
      for (let i = 0; i < tiers; i++) {
        const bottom = -10 - i * step
        const top = Math.max(-height, bottom - step * 1.75)
        const w = half * (1 - (i / tiers) * 0.72)
        const j = () => rng.range(-2, 2)
        const sag = step * 0.2
        // foliage: bright and dark half with a ragged hem
        poly(
          ctx,
          '#2d6d60',
          0,
          top,
          -w,
          bottom + sag,
          -w * 0.72,
          bottom + sag * 0.2 + j(),
          -w * 0.46,
          bottom + sag * 1.4,
          -w * 0.2,
          bottom + sag * 0.5,
          0,
          bottom + sag * 1.7,
        )
        poly(
          ctx,
          '#173f45',
          0,
          top,
          w,
          bottom + sag,
          w * 0.7,
          bottom + sag * 0.3 + j(),
          w * 0.42,
          bottom + sag * 1.5,
          w * 0.18,
          bottom + sag * 0.4,
          0,
          bottom + sag * 1.7,
        )
        // snow lying on the branches; the very tip stays green, or it vanishes against the snow
        const last = i === tiers - 1
        const from = last ? top + (bottom - top) * 0.3 : top
        const cap = last ? 0.78 : 0.62
        const cy = top + (bottom - top) * cap
        const cw = w * cap
        const tip = last ? cw * 0.42 : 0
        poly(
          ctx,
          SNOW,
          0,
          from,
          -tip,
          from + 3,
          -cw,
          cy + 1,
          -cw * 0.62,
          cy - 4,
          -cw * 0.36,
          cy + 5 + j(),
          -cw * 0.12,
          cy - 3,
          0,
          cy + 3,
        )
        poly(
          ctx,
          SNOW_SHADE,
          0,
          from,
          tip,
          from + 3,
          cw,
          cy + 1,
          cw * 0.66,
          cy - 5,
          cw * 0.4,
          cy + 4 + j(),
          cw * 0.16,
          cy - 4,
          0,
          cy + 3,
        )
      }
    },
  }
}

function branches(ctx, rng, x, y, angle, length, width, depth, snow) {
  const nx = x + Math.cos(angle) * length
  const ny = y + Math.sin(angle) * length
  line(
    ctx,
    snow ? SNOW : '#4b3a45',
    snow ? width * 0.55 : width,
    x - (snow ? width * 0.3 : 0),
    y - (snow ? width * 0.35 : 0),
    nx - (snow ? width * 0.3 : 0),
    ny - (snow ? width * 0.35 : 0),
  )
  if (!depth) return
  const forks = depth > 2 ? 3 : 2
  for (let i = 0; i < forks; i++) {
    const spread = (i - (forks - 1) / 2) * rng.range(0.55, 0.85) + rng.range(-0.16, 0.16)
    branches(
      ctx,
      rng,
      nx,
      ny,
      angle + spread,
      length * rng.range(0.66, 0.82),
      width * 0.62,
      depth - 1,
      snow,
    )
  }
}

function bareTree(height, depth, seed, trunk) {
  return {
    bounds: [-height * 0.62, -height * 1.08, height * 0.62, 8],
    draw(ctx) {
      ctx.lineCap = 'round'
      const base = height * 0.3
      branches(ctx, createRng(seed), 0, 2, -Math.PI / 2, base, trunk, depth, false)
      branches(ctx, createRng(seed), 0, 2, -Math.PI / 2, base, trunk, depth, true)
      line(ctx, '#33283a', trunk * 0.4, trunk * 0.26, 2, trunk * 0.2, -base * 0.9)
    },
  }
}

const rock = (shape) => ({
  bounds: [-30, -36, 32, 12],
  draw(ctx) {
    if (shape === 0) {
      poly(ctx, '#7f89a6', -24, 4, -20, -14, -7, -27, 3, -10, -2, 8)
      poly(ctx, '#59627f', -2, 8, 3, -10, -7, -27, 10, -24, 21, -9, 24, 3, 12, 9)
      poly(ctx, '#434b69', 3, -10, 21, -9, 24, 3, 12, 9, -2, 8)
      poly(ctx, SNOW, -20, -14, -7, -29, 10, -26, 17, -15, 8, -17, 3, -11, -4, -18, -11, -12)
      poly(ctx, SNOW_SHADE, 10, -26, 17, -15, 8, -17, 3, -20)
    } else {
      poly(ctx, '#7f89a6', -26, 5, -17, -9, -4, -16, -6, 8)
      poly(ctx, '#59627f', -6, 8, -4, -16, 12, -18, 25, -4, 26, 4, 8, 10)
      poly(ctx, '#434b69', 6, -5, 25, -4, 26, 4, 8, 10, -1, 9)
      poly(ctx, SNOW, -17, -9, -4, -19, 12, -20, 21, -9, 9, -8, 3, -12, -6, -8)
    }
    poly(ctx, SNOW, -28, 8, -16, 2, -4, 9, 10, 8, 20, 3, 29, 7, 14, 12, -12, 12)
  },
})

/* --- Piste furniture ------------------------------------------------------ */

const gate = (colour) => ({
  // Drawn upright; the renderer tilts it when somebody ran into it
  bounds: [-5, -62, 30, 5],
  draw(ctx) {
    ctx.lineCap = 'round'
    line(ctx, PISTE[colour], 4.4, 0, 0, 0, -58)
    line(ctx, PISTE[colour], 3.4, 25, -20, 25, -56)
    poly(ctx, PISTE[colour], 0, -52, 25, -52, 25, -26, 0, -26)
    poly(ctx, SNOW, 6, -43, 19, -43, 19, -35, 6, -35)
    ctx.globalAlpha = 0.3
    line(ctx, SNOW, 1.4, -1.2, -4, -1.2, -56)
    ctx.globalAlpha = 1
  },
})

const pole = (colour, right) => ({
  bounds: [-5, -44, 6, 4],
  draw(ctx) {
    ctx.lineCap = 'round'
    line(ctx, PISTE[colour], 4, 0, 0, 0, -38)
    line(ctx, right ? '#ff6a2b' : SNOW, 4, 0, -32, 0, -38)
  },
})

const stageSign = (colour) => ({
  bounds: [-24, -92, 26, 5],
  draw(ctx) {
    line(ctx, '#6d7690', 4, 0, 0, 0, -56)
    line(ctx, '#4b536d', 1.6, 1.3, 0, 1.3, -56)
    if (colour === 'yellow') {
      // Skirouten are marked with a diamond
      poly(ctx, SNOW, 0, -92, 23, -68, 0, -44, -23, -68)
      poly(ctx, PISTE.yellow, 0, -87, 18, -68, 0, -49, -18, -68)
      drawBoot(ctx, -10, -79, 21, INK)
    } else {
      blob(ctx, SNOW, 0, -68, 22)
      blob(ctx, PISTE[colour], 0, -68, 18.5)
      drawBoot(ctx, -11, -80, 23, SNOW)
    }
  },
})

const board = (rows, w, fill, ink) => ({
  bounds: [-w / 2 - 12, -78, w / 2 + 12, 5],
  draw(ctx) {
    const h = 15 + rows.length * 15
    for (const s of [-1, 1]) {
      line(ctx, '#6d7690', 4, s * (w / 2 - 14), 0, s * (w / 2 - 14), -30)
    }
    if (fill === PISTE.yellow) {
      // like the yellow hiking signs: an arrow on the right
      poly(
        ctx,
        fill,
        -w / 2,
        -26 - h,
        w / 2 - 4,
        -26 - h,
        w / 2 + 11,
        -26 - h / 2,
        w / 2 - 4,
        -26,
        -w / 2,
        -26,
      )
    } else {
      rounded(ctx, fill, -w / 2, -26 - h, w, h, 3)
    }
    poly(ctx, SNOW, -w / 2, -26 - h, -w / 2 + 5, -30 - h, w / 2 - 14, -31 - h, w / 2 - 4, -26 - h)
    rows.forEach((row, i) => label(ctx, row, 0, -26 - h + 17.5 + i * 15, 12.5, ink))
  },
})

const cannon = {
  bounds: [-24, -62, 34, 8],
  draw(ctx) {
    ctx.lineCap = 'round'
    line(ctx, '#3b4461', 4, -13, 2, 0, -22, 13, 3)
    line(ctx, '#3b4461', 4, 0, -18, 0, -30)
    // the turbine: yellow like every second one in the Alps
    ctx.save()
    ctx.translate(2, -40)
    ctx.rotate(0.3)
    rounded(ctx, '#e0a800', -16, -17, 30, 34, 9)
    rounded(ctx, PISTE.yellow, -18, -17, 26, 30, 9)
    blob(ctx, '#e9eef8', 13, 0, 9, 17)
    blob(ctx, '#28304a', 14, 0, 7, 14)
    blob(ctx, '#8c97b5', 15, 0, 2.4, 4.4)
    ctx.restore()
    poly(ctx, SNOW, -18, -52, -9, -60, 4, -57, 9, -51, -4, -54)
  },
}

const ramp = (half, length, lip, colour, shovelled) => ({
  bounds: [-half - 26, -length - lip - 8, half + 26, 16],
  draw(ctx) {
    const top = -length
    // heaped up sides
    poly(ctx, SNOW_SHADE, half, top + 6, half + 18, 6, half + 6, 12, half, 0)
    poly(ctx, SNOW, -half, top + 6, -half - 18, 5, -half - 4, 11, -half, 0)
    // run-up, rising towards the lip
    poly(ctx, '#f7fbff', -half, top, half, top, half + 3, -lip, -half - 3, -lip)
    poly(ctx, '#e4edfa', half * 0.45, top, half, top, half + 3, -lip, half * 0.5, -lip)
    // the front of the lip is in the shade
    poly(ctx, '#8ea3d6', -half - 3, -lip, half + 3, -lip, half + 5, 7, -half - 5, 7)
    poly(ctx, '#768cc6', half * 0.5, -lip, half + 3, -lip, half + 5, 7, half * 0.5, 7)
    if (shovelled) {
      // built by hand, and it shows
      const rng = createRng(12)
      for (let i = 0; i < 26; i++) {
        const s = rng.sign()
        const x = s * (half + rng.range(-4, 19))
        const y = rng.range(top + 12, 9)
        const r = rng.range(3.5, 8)
        blob(ctx, SNOW_SHADE, x + 1.5, y + 1.5, r, r * 0.8)
        blob(ctx, SNOW, x - 0.6, y - 0.6, r * 0.86, r * 0.68)
      }
      for (let i = 0; i < 16; i++) {
        const x = rng.range(-half, half)
        blob(
          ctx,
          i % 2 ? '#a9bbe6' : '#c4d2f1',
          x,
          rng.range(-lip + 4, 4),
          rng.range(3, 7),
          rng.range(2, 4),
        )
      }
    } else {
      poly(
        ctx,
        SNOW,
        -half - 4,
        9,
        -half * 0.3,
        5,
        half * 0.4,
        9,
        half + 5,
        5,
        half + 6,
        12,
        -half - 6,
        13,
      )
    }
    // sprayed line along the edge
    ctx.lineCap = 'butt'
    line(ctx, colour, 4, -half - 2, -lip + 1, half + 2, -lip + 1)
    ctx.globalAlpha = 0.85
    line(ctx, colour, 2.4, -half + 5, top + 4, -half + 3, -lip)
    line(ctx, colour, 2.4, half - 5, top + 4, half - 3, -lip)
    ctx.globalAlpha = 1
  },
  lights(ctx) {
    ctx.globalAlpha = 0.5
    poly(ctx, SNOW, -half, -length, half, -length, half + 3, -lip, -half - 3, -lip)
    ctx.globalAlpha = 1
    line(ctx, colour, 4, -half - 2, -lip + 1, half + 2, -lip + 1)
    line(ctx, colour, 2.4, -half + 5, -length + 4, -half + 3, -lip)
    line(ctx, colour, 2.4, half - 5, -length + 4, half - 3, -lip)
  },
})

/* --- Things to collect ---------------------------------------------------- */

const can = {
  bounds: [-17, -34, 17, 8],
  draw(ctx) {
    // crushed ice from the fountain trough
    poly(ctx, '#d9ecff', -14, 2, -9, -8, 0, -4, 9, -9, 14, 1, 7, 7, -8, 7)
    poly(ctx, '#a7c9ef', 0, -4, 9, -9, 14, 1, 7, 7, 2, 5)
    rounded(ctx, '#0a4fae', -8, -29, 16, 27, 3.5)
    rounded(ctx, '#2f80e8', -8, -29, 8, 27, [3.5, 0, 0, 3.5])
    poly(ctx, SNOW, -8, -20, 8, -23, 8, -12, -8, -9)
    blob(ctx, PISTE.red, 0, -16, 3.6)
    blob(ctx, '#dfe6f2', 0, -29, 7.6, 2.6)
    blob(ctx, '#97a5c0', 0, -29, 4, 1.2)
    poly(ctx, '#ffffff', -13, 5, -7, -3, -2, 4, 4, -2, 12, 5, 5, 8, -7, 8)
  },
}

const beer = {
  bounds: [-19, -42, 24, 8],
  draw(ctx) {
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#fbe3ad'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(12, -15, 7.5, -1.4, 1.4)
    ctx.stroke()
    rounded(ctx, '#e58a00', -13, -30, 25, 32, 4)
    rounded(ctx, '#ffb52e', -13, -30, 14, 32, [4, 0, 0, 4])
    ctx.globalAlpha = 0.6
    line(ctx, '#ffe2a0', 2.6, -8, -24, -8, -4)
    line(ctx, '#ffd27a', 2, -1, -24, -1, -4)
    ctx.globalAlpha = 1
    blob(ctx, SNOW, -9, -31, 7.5)
    blob(ctx, SNOW, 1, -34, 8.5)
    blob(ctx, SNOW_SHADE, 10, -30, 5.5)
    blob(ctx, SNOW, 8, -32, 6)
    rounded(ctx, SNOW, -14, -31, 26, 6, 3)
  },
}

const beanie = {
  bounds: [-26, -48, 27, 10],
  draw(ctx) {
    ctx.beginPath()
    ctx.fillStyle = '#232a3d'
    ctx.moveTo(-17, -8)
    ctx.bezierCurveTo(-18, -38, 18, -38, 17, -8)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.fillStyle = '#3a445f'
    ctx.moveTo(-17, -8)
    ctx.bezierCurveTo(-18, -36, -2, -33, 0, -31)
    ctx.lineTo(-3, -8)
    ctx.closePath()
    ctx.fill()
    rounded(ctx, INK, -20, -13, 40, 13, 5)
    rounded(ctx, '#3a445f', -20, -13, 16, 13, [5, 0, 0, 5])
    blob(ctx, PISTE.red, 0, -36, 8)
    blob(ctx, '#ff6a5e', -2.5, -38, 4)
    drawBoot(ctx, -7, -29, 14, SNOW)
  },
}

/* --- Gnomes: seven, all different, all too small ---------------------------- */

const GNOMES = [
  ['#6b4fb3', '#2f7d4f'],
  ['#e1231a', '#23408f'],
  ['#2c3148', '#c22a20'],
  ['#1b62c4', '#3d5a3a'],
  ['#8f1d2c', '#1b62c4'],
  ['#34405e', '#8a5a2b'],
  ['#ffcf1a', '#e1231a'],
]

const gnome = ([hat, coat]) => ({
  bounds: [-17, -48, 18, 6],
  draw(ctx) {
    blob(ctx, '#3a2632', -5, -1, 5.5, 3)
    blob(ctx, '#3a2632', 5, -1, 5.5, 3)
    poly(ctx, coat, -11, -3, -8, -19, 8, -19, 11, -3)
    ctx.globalAlpha = 0.25
    poly(ctx, '#000000', 1, -19, 8, -19, 11, -3, 2, -3)
    ctx.globalAlpha = 1
    line(ctx, INK, 2.4, -10.4, -8, 10.4, -8)
    // beard, nose, hat
    poly(ctx, SNOW, -8, -22, 8, -22, 6, -12, 0, -6, -6, -12)
    poly(ctx, SNOW_SHADE, 1, -22, 8, -22, 6, -12, 0, -6)
    blob(ctx, '#f2b48c', 0, -23, 6.5, 5)
    blob(ctx, '#e8836a', 0, -21.4, 2.8, 2.4)
    blob(ctx, INK, -2.8, -24.4, 0.9)
    blob(ctx, INK, 2.8, -24.4, 0.9)
    poly(ctx, hat, -9.5, -26, 9.5, -26, 5, -38, -4, -47)
    ctx.globalAlpha = 0.25
    poly(ctx, '#000000', 1, -26, 9.5, -26, 5, -38, -4, -47)
    ctx.globalAlpha = 1
    poly(ctx, SNOW, -10, -25, 10, -25, 9, -28, -9, -28)
  },
})

/* --- Vehicles --------------------------------------------------------------- */

const groomer = {
  // Comes down the slope towards the viewer: blade in front, tiller behind
  bounds: [-56, -78, 58, 24],
  draw(ctx) {
    rounded(ctx, '#232a3d', -47, -34, 22, 46, 6)
    rounded(ctx, '#232a3d', 25, -34, 22, 46, 6)
    for (let y = -30; y < 10; y += 7) {
      line(ctx, '#566080', 2, -45, y, -27, y)
      line(ctx, '#3a4361', 2, 27, y, 45, y)
    }
    rounded(ctx, '#b81710', -29, -42, 58, 46, 6)
    rounded(ctx, PISTE.red, -29, -44, 58, 32, 6)
    // cab
    rounded(ctx, '#8e120c', -24, -72, 48, 34, 6)
    rounded(ctx, PISTE.red, -24, -72, 48, 9, [6, 6, 0, 0])
    poly(ctx, '#bfe0ff', -20, -62, 20, -62, 23, -42, -23, -42)
    poly(ctx, '#86b6e6', 2, -62, 20, -62, 23, -42, 8, -42)
    line(ctx, '#8e120c', 2.4, 0, -62, 0, -42)
    poly(ctx, SNOW, -24, -71, -16, -76, 14, -77, 24, -71)
    rounded(ctx, '#ff6a2b', -5, -80 + 3, 10, 6, 2)
    label(ctx, 'Pischte', 0, -20, 12, SNOW)
    // blade
    poly(ctx, '#dfe5ef', -52, 2, 52, 2, 55, 18, -55, 18)
    poly(ctx, '#a4afc6', -54, 11, 54, 11, 55, 18, -55, 18)
    poly(ctx, SNOW, -56, 20, -40, 11, -20, 17, 4, 10, 24, 17, 44, 11, 57, 20, 30, 24, -34, 24)
    for (const x of [-20, 20]) blob(ctx, '#ffe9b0', x, -13 + 5, 4.4)
  },
  lights(ctx) {
    for (const x of [-20, 20]) blob(ctx, '#fff4cf', x, -8, 4.6)
    blob(ctx, '#ffcf1a', 0, -74, 5, 3.4)
  },
}

/** Passengers in the boot, skis upright. Lit after dark, they are what you aim for. */
function carRiders(ctx) {
  ctx.lineCap = 'round'
  drawPerson(ctx, {
    x: -52,
    y: 0,
    jacket: '#2a5d93',
    yoke: '#1c2438',
    pants: '#1c2438',
    hat: '#12151c',
    sitting: true,
  })
  drawPerson(ctx, {
    x: -63,
    y: 4,
    jacket: '#1c2438',
    yoke: '#5a6377',
    pants: '#b98552',
    hat: '#12151c',
    sitting: true,
  })
  line(ctx, '#e1231a', 4.6, -46, -14, -40, -74)
  line(ctx, '#ffffff', 2, -44.4, -30, -41, -64)
  line(ctx, '#d6e043', 4.6, -56, -10, -58, -70)
  line(ctx, '#12151c', 2, -56.6, -26, -57.8, -58)
}

/** The green Peugeot, driving to the right, boot open at the back (left). */
function carSide(ctx) {
  const green = '#1f4a45'
  const dark = '#12302f'
  blob(ctx, '#8d9fc9', 0, 6, 62, 7)
  carRiders(ctx)
  // open lid
  poly(ctx, dark, -40, -40, -36, -45, -50, -68, -55, -65)
  poly(ctx, SNOW, -36, -46, -50, -69, -55, -68, -52, -72, -46, -71, -34, -48)
  // body
  ctx.fillStyle = green
  ctx.beginPath()
  ctx.moveTo(-46, -2)
  ctx.lineTo(-47, -20)
  ctx.lineTo(-40, -25)
  ctx.lineTo(-30, -26)
  ctx.bezierCurveTo(-22, -43, -16, -44, 2, -44)
  ctx.bezierCurveTo(14, -44, 20, -38, 30, -27)
  ctx.bezierCurveTo(48, -25, 58, -22, 60, -15)
  ctx.lineTo(61, -3)
  ctx.closePath()
  ctx.fill()
  poly(ctx, dark, -47, -11, 61, -11, 61, -3, -46, -2)
  poly(ctx, '#bfe0ff', -24, -27, -17, -39, -2, -40, -2, -27)
  poly(ctx, '#8fbce8', 2, -27, 2, -40, 12, -38, 23, -27)
  line(ctx, '#2f6a62', 1.6, 0, -26, 0, -6)
  poly(ctx, SNOW, -20, -42, -12, -47, 6, -47, 14, -42, 2, -44)
  poly(ctx, SNOW, 32, -27, 40, -30, 54, -25, 58, -20, 44, -24)
  rounded(ctx, '#fff1c4', 54, -19, 7, 6, 2)
  rounded(ctx, PISTE.red, -47, -19, 5, 7, 1)
  for (const x of [-27, 38]) {
    blob(ctx, INK, x, -1, 11)
    blob(ctx, '#aab4c8', x, -1, 5.6)
    blob(ctx, '#5f6a85', x, -1, 2)
  }
}

const car = (direction) => ({
  bounds: direction > 0 ? [-80, -80, 68, 16] : [-68, -80, 80, 16],
  draw(ctx) {
    ctx.save()
    ctx.scale(direction, 1)
    carSide(ctx)
    ctx.restore()
  },
  lights(ctx) {
    ctx.save()
    ctx.scale(direction, 1)
    rounded(ctx, '#fff6d6', 54, -19, 7, 6, 2)
    rounded(ctx, '#ff4a3c', -47, -19, 5, 7, 1)
    carRiders(ctx)
    ctx.restore()
  },
})

/** The same car coming straight down, with one more passenger than before. */
const carFront = {
  bounds: [-48, -112, 48, 14],
  draw(ctx) {
    ctx.lineCap = 'round'
    blob(ctx, '#8d9fc9', 0, 6, 42, 7)
    poly(ctx, '#12302f', -32, -52, 32, -52, 28, -82, -28, -82)
    poly(ctx, SNOW, -28, -82, 28, -82, 24, -87, -24, -87)
    line(ctx, '#e1231a', 4.6, -17, -40, -22, -106)
    line(ctx, '#ffffff', 2, -18, -56, -21.4, -96)
    line(ctx, '#d6e043', 4.6, 18, -40, 25, -102)
    line(ctx, '#1b62c4', 4.6, 3, -40, 5, -108)
    drawPerson(ctx, {
      x: -17,
      y: -34,
      jacket: '#1c2438',
      yoke: '#5a6377',
      pants: '#b98552',
      hat: '#12151c',
      cheer: 1,
    })
    drawPerson(ctx, {
      x: 17,
      y: -34,
      jacket: '#2a5d93',
      yoke: '#1c2438',
      pants: '#1c2438',
      hat: '#12151c',
    })
    drawPerson(ctx, {
      x: 0,
      y: -31,
      jacket: '#1c2438',
      yoke: '#8a93a8',
      pants: '#1c2438',
      hat: '#e1231a',
      cheer: 2,
    })
    const green = '#1f4a45'
    poly(ctx, green, -36, -26, -27, -48, 27, -48, 36, -26)
    poly(ctx, '#bfe0ff', -30, -28, -23, -44, 23, -44, 30, -28)
    poly(ctx, '#8fbce8', 4, -28, 8, -44, 23, -44, 30, -28)
    rounded(ctx, green, -40, -29, 80, 28, 7)
    rounded(ctx, '#12302f', -40, -12, 80, 12, 5)
    poly(ctx, SNOW, -34, -29, -24, -33, 20, -33, 34, -29, 0, -27)
    rounded(ctx, INK, -14, -20, 28, 7, 2)
    rounded(ctx, '#fff1c4', -37, -22, 14, 8, 3)
    rounded(ctx, '#fff1c4', 23, -22, 14, 8, 3)
    rounded(ctx, SNOW, -10, -9, 20, 6, 1)
    rounded(ctx, INK, -38, -2, 14, 10, 3)
    rounded(ctx, INK, 24, -2, 14, 10, 3)
  },
  lights(ctx) {
    rounded(ctx, '#fff9e2', -37, -22, 14, 8, 3)
    rounded(ctx, '#fff9e2', 23, -22, 14, 8, 3)
  },
}

/* --- Chestehouz ------------------------------------------------------------- */

const GLOW = '#ffcf6e'

const HOUSES = [
  { wall: '#f6ead2', shade: '#cdbfae', roof: '#8a3b2c', roofShade: '#642a2a', shutter: '#3f6e58' },
  { wall: '#fdf8ee', shade: '#ccd0de', roof: '#6b4038', roofShade: '#4a2d33', shutter: '#b5392b' },
  { wall: '#f1c98c', shade: '#c99b6b', roof: '#7a3a2e', roofShade: '#582a2b', shutter: '#5b4a42' },
]

function houseWindows(ctx, fill) {
  for (const x of [-44, -14, 16]) {
    ctx.fillStyle = fill
    ctx.fillRect(x, -28, 13, 15)
    ctx.fillRect(x, -56, 13, 14)
  }
  ctx.fillStyle = fill
  ctx.fillRect(-14, -80, 11, 11)
}

const house = ({ wall, shade, roof, roofShade, shutter }) => ({
  bounds: [-72, -122, 84, 8],
  draw(ctx) {
    // side wall, then gable
    poly(ctx, shade, 40, 0, 40, -64, 68, -70, 68, -4)
    poly(ctx, wall, -56, 0, -56, -64, -8, -104, 40, -64, 40, 0)
    // roof: far side in shade with the chimney
    poly(ctx, '#7c5a55', 26, -112, 36, -112, 36, -90, 26, -96)
    poly(ctx, SNOW, 25, -116, 37, -116, 37, -111, 25, -111)
    poly(ctx, roofShade, -8, -110, 26, -116, 80, -68, 46, -60)
    poly(ctx, SNOW_SHADE, -8, -112, 26, -118, 80, -71, 66, -70, 40, -92, 20, -96, 4, -100)
    poly(ctx, roof, -8, -112, -64, -64, -60, -58, -8, -102, 44, -58, 48, -63)
    poly(
      ctx,
      SNOW,
      -8,
      -117,
      -67,
      -67,
      -62,
      -61,
      -40,
      -80,
      -24,
      -90,
      -8,
      -106,
      10,
      -92,
      30,
      -72,
      45,
      -60,
      50,
      -65,
    )
    // windows with shutters
    for (const x of [-44, -14, 16]) {
      for (const y of [-28, -56]) {
        ctx.fillStyle = shutter
        ctx.fillRect(x - 5, y, 23, 15)
      }
    }
    houseWindows(ctx, '#4c5a80')
    poly(ctx, SNOW, -60, 2, -40, -4, -10, 1, 20, -3, 44, 1, 74, -2, 76, 6, -58, 7)
  },
  lights(ctx) {
    houseWindows(ctx, GLOW)
    ctx.strokeStyle = 'rgb(120 60 20 / 0.55)'
    ctx.lineWidth = 1.4
    for (const x of [-44, -14, 16]) {
      for (const y of [-28, -56]) {
        ctx.beginPath()
        ctx.moveTo(x + 6.5, y)
        ctx.lineTo(x + 6.5, y + 15)
        ctx.stroke()
      }
    }
  },
})

const barn = {
  // the big farm roofs of the village
  bounds: [-112, -128, 118, 8],
  draw(ctx) {
    poly(ctx, '#f0e6d4', -92, 0, -92, -40, 96, -40, 96, 0)
    poly(ctx, '#7a5344', -20, 0, -20, -46, 96, -46, 96, 0)
    for (let x = -14; x < 96; x += 9) line(ctx, '#5e3d36', 1.4, x, 0, x, -46)
    poly(ctx, '#4b3030', 22, 0, 22, -34, 62, -34, 62, 0)
    poly(ctx, '#8a4434', -108, -38, -78, -106, 82, -106, 114, -38)
    poly(ctx, '#703429', 20, -106, 82, -106, 114, -38, 34, -38)
    for (let y = -46; y > -76; y -= 9)
      line(ctx, '#5e2c27', 1.2, -103 + (-38 - y) * 0.42, y, 109 - (-38 - y) * 0.45, y)
    poly(
      ctx,
      SNOW,
      -80,
      -112,
      84,
      -112,
      104,
      -66,
      84,
      -72,
      62,
      -62,
      38,
      -74,
      12,
      -64,
      -14,
      -76,
      -40,
      -64,
      -66,
      -74,
      -98,
      -62,
    )
    poly(ctx, SNOW_SHADE, 30, -112, 84, -112, 104, -66, 84, -72, 62, -62, 44, -71)
    ctx.fillStyle = '#4c5a80'
    ctx.fillRect(-80, -30, 13, 16)
    ctx.fillRect(-52, -30, 13, 16)
    poly(ctx, SNOW, -100, 3, -60, -3, -20, 2, 30, -3, 80, 2, 108, -2, 110, 7, -98, 8)
  },
  lights(ctx) {
    ctx.fillStyle = GLOW
    ctx.fillRect(-80, -30, 13, 16)
    ctx.fillRect(-52, -30, 13, 16)
    ctx.fillStyle = '#ffb347'
    ctx.fillRect(22, -34, 40, 34)
  },
}

const church = {
  // St. Peter in Kestenholz: yellow tower, green onion dome
  bounds: [-60, -318, 190, 10],
  draw(ctx) {
    // nave
    poly(ctx, '#f2d58d', 20, 0, 20, -72, 160, -72, 160, 0)
    poly(ctx, '#d8b36f', 110, 0, 110, -72, 160, -72, 160, 0)
    poly(ctx, '#7f3c30', 14, -68, 34, -128, 146, -128, 172, -68)
    poly(
      ctx,
      SNOW,
      32,
      -133,
      148,
      -133,
      164,
      -96,
      140,
      -100,
      116,
      -90,
      90,
      -101,
      64,
      -91,
      40,
      -100,
      22,
      -92,
    )
    poly(ctx, SNOW_SHADE, 96, -133, 148, -133, 164, -96, 140, -100, 116, -90, 98, -98)
    // tower
    poly(ctx, '#f7dc97', -26, 0, -26, -190, 26, -190, 26, 0)
    poly(ctx, '#d9b472', 6, 0, 6, -190, 26, -190, 26, 0)
    poly(ctx, '#fff6df', -29, -190, 29, -190, 29, -196, -29, -196)
    poly(ctx, '#fff6df', -29, -132, 29, -132, 29, -136, -29, -136)
    // green copper dome with the spire
    ctx.fillStyle = '#3f8f74'
    ctx.beginPath()
    ctx.moveTo(-31, -196)
    ctx.bezierCurveTo(-24, -204, -18, -206, -17, -212)
    ctx.bezierCurveTo(-30, -226, -14, -242, -4, -252)
    ctx.lineTo(0, -300)
    ctx.lineTo(4, -252)
    ctx.bezierCurveTo(14, -242, 30, -226, 17, -212)
    ctx.bezierCurveTo(18, -206, 24, -204, 31, -196)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#28695f'
    ctx.beginPath()
    ctx.moveTo(8, -196)
    ctx.bezierCurveTo(9, -204, 8, -206, 7, -212)
    ctx.bezierCurveTo(12, -226, 8, -242, 0, -254)
    ctx.lineTo(0, -300)
    ctx.lineTo(4, -252)
    ctx.bezierCurveTo(14, -242, 30, -226, 17, -212)
    ctx.bezierCurveTo(18, -206, 24, -204, 31, -196)
    ctx.closePath()
    ctx.fill()
    poly(ctx, SNOW, -22, -222, -16, -234, -6, -246, -9, -232, -14, -222)
    poly(ctx, SNOW, -31, -196, -22, -203, 10, -203, 26, -199, 31, -196)
    ctx.lineCap = 'butt'
    line(ctx, '#e8b93c', 2.4, 0, -298, 0, -316)
    line(ctx, '#e8b93c', 2.4, -5, -310, 5, -310)
    blob(ctx, '#fff6df', 0, -166, 15)
    blob(ctx, '#1b3a6b', 0, -166, 12.5)
    line(ctx, '#f6d77a', 1.8, 0, -166, 0, -175)
    line(ctx, '#f6d77a', 1.8, 0, -166, 6, -163)
    churchWindows(ctx, '#4c5a80')
    poly(ctx, SNOW, -34, 4, -10, -3, 30, 2, 80, -4, 130, 2, 176, -2, 180, 9, -34, 9)
  },
  lights(ctx) {
    churchWindows(ctx, GLOW)
  },
}

function churchWindows(ctx, fill) {
  ctx.fillStyle = fill
  for (const x of [38, 70, 102, 134]) {
    ctx.beginPath()
    ctx.roundRect(x, -56, 12, 34, [6, 6, 0, 0])
    ctx.fill()
  }
  ctx.beginPath()
  ctx.roundRect(-6, -122, 12, 24, [6, 6, 0, 0])
  ctx.roundRect(-8, -30, 16, 30, [8, 8, 0, 0])
  ctx.fill()
}

const chapel = {
  // the little one next to it with the curved gable
  bounds: [-56, -160, 58, 8],
  draw(ctx) {
    ctx.fillStyle = '#f6d98f'
    ctx.beginPath()
    ctx.moveTo(-46, 0)
    ctx.lineTo(-46, -48)
    ctx.bezierCurveTo(-40, -50, -34, -54, -32, -66)
    ctx.bezierCurveTo(-26, -92, 26, -92, 32, -66)
    ctx.bezierCurveTo(34, -54, 40, -50, 46, -48)
    ctx.lineTo(46, 0)
    ctx.closePath()
    ctx.fill()
    ctx.lineWidth = 5
    ctx.strokeStyle = SNOW
    ctx.beginPath()
    ctx.moveTo(-48, -49)
    ctx.bezierCurveTo(-40, -51, -34, -55, -32, -67)
    ctx.bezierCurveTo(-26, -93, 26, -93, 32, -67)
    ctx.bezierCurveTo(34, -55, 40, -51, 48, -49)
    ctx.stroke()
    poly(ctx, '#4a4f66', -9, -86, 9, -86, 8, -100, -8, -100)
    ctx.fillStyle = '#33394f'
    ctx.beginPath()
    ctx.moveTo(-11, -100)
    ctx.bezierCurveTo(-18, -112, -4, -118, 0, -128)
    ctx.bezierCurveTo(4, -118, 18, -112, 11, -100)
    ctx.closePath()
    ctx.fill()
    line(ctx, '#33394f', 2, 0, -126, 0, -152)
    chapelWindows(ctx, '#4c5a80')
    poly(ctx, SNOW, -54, 3, -20, -3, 14, 2, 54, -3, 56, 6, -54, 7)
  },
  lights(ctx) {
    chapelWindows(ctx, GLOW)
  },
}

function chapelWindows(ctx, fill) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.roundRect(-32, -36, 11, 22, [5.5, 5.5, 0, 0])
  ctx.roundRect(21, -36, 11, 22, [5.5, 5.5, 0, 0])
  ctx.roundRect(-9, -32, 18, 32, [9, 9, 0, 0])
  ctx.fill()
  blob(ctx, fill, 0, -58, 7)
}

const hut = {
  // the Paradisli shed: boards, tin roof, old skis on the wall
  bounds: [-76, -76, 80, 8],
  draw(ctx) {
    poly(ctx, '#6a4a40', -64, 0, -64, -46, 66, -46, 66, 0)
    poly(ctx, '#543a37', 14, 0, 14, -46, 66, -46, 66, 0)
    for (let x = -58; x < 66; x += 10) line(ctx, '#47302f', 1.3, x, 0, x, -46)
    ctx.fillStyle = '#4c5a80'
    ctx.fillRect(-12, -34, 40, 18)
    line(ctx, '#e1231a', 3.4, -50, -8, -34, -40)
    line(ctx, '#d6e043', 3.4, -34, -8, -50, -40)
    poly(ctx, '#7b8499', -74, -44, -60, -62, 70, -62, 78, -44)
    poly(ctx, SNOW, -64, -68, 72, -68, 80, -47, 50, -52, 20, -46, -10, -52, -42, -46, -76, -47)
    poly(ctx, SNOW, -72, 3, -30, -3, 10, 2, 50, -3, 74, 1, 74, 7, -72, 7)
  },
  lights(ctx) {
    ctx.fillStyle = GLOW
    ctx.fillRect(-12, -34, 40, 18)
  },
}

const lamp = (side) => ({
  bounds: [-30, -106, 30, 4],
  draw(ctx) {
    ctx.lineCap = 'round'
    line(ctx, '#3b4461', 3.6, 0, 0, 0, -98, side * 18, -102)
    poly(ctx, '#232a3d', side * 12, -103, side * 27, -103, side * 25, -97, side * 13, -97)
    poly(ctx, SNOW, side * 11, -103, side * 27, -103, side * 20, -106)
  },
  lights(ctx) {
    poly(ctx, '#fff1c4', side * 13, -98, side * 25, -98, side * 24, -94, side * 14, -94)
  },
})

const trough = {
  // cooling system: fountain trough plus ice. Swiss engineering.
  bounds: [-54, -58, 58, 12],
  draw(ctx) {
    poly(ctx, '#6d584f', -44, -10, -38, -10, -38, -54, -44, -54)
    line(ctx, '#aab4c8', 3, -40, -44, -26, -44, -26, -38)
    poly(ctx, '#a6aec0', -46, -24, 46, -24, 42, 6, -42, 6)
    poly(ctx, '#838da6', 14, -24, 46, -24, 42, 6, 14, 6)
    poly(ctx, '#e9f4ff', -40, -24, 40, -24, 34, -32, -34, -32)
    const rng = createRng(8)
    for (let i = 0; i < 9; i++) {
      const x = -34 + i * 8.4
      ctx.save()
      ctx.translate(x, -28 + rng.range(-3, 2))
      ctx.rotate(rng.range(-0.9, 0.9))
      rounded(ctx, i % 2 ? '#0a4fae' : '#2f80e8', -4, -8, 8, 13, 2)
      ctx.fillStyle = SNOW
      ctx.fillRect(-4, -4, 8, 4)
      ctx.restore()
    }
    for (let i = 0; i < 14; i++) {
      const x = rng.range(-38, 38)
      const y = rng.range(-29, -22)
      poly(ctx, i % 2 ? '#ffffff' : '#c9e2fb', x - 3, y, x, y - 4, x + 4, y - 1, x + 1, y + 3)
    }
    line(ctx, '#c3cad8', 3, -46, -23, 46, -23)
  },
}

const CROWD = [
  [
    { x: -46, jacket: '#1c2438', yoke: '#8a93a8', pants: '#1c2438', hat: '#12151c', cheer: 1 },
    { x: -18, jacket: '#d07a1e', yoke: '#1c2438', pants: '#1c2438', hat: '#12151c', cheer: 2 },
    { x: 10, jacket: '#1c2438', yoke: '#8a93a8', pants: '#b98552', hat: '#e1231a', cheer: 0 },
    { x: 38, jacket: '#2f7d4f', yoke: '#1b62c4', pants: '#1c2438', hat: '#ffcf1a', cheer: 1 },
  ],
  [
    { x: -40, jacket: '#1c2438', yoke: '#8a93a8', pants: '#1c2438', hat: '#1b62c4', cheer: 2 },
    { x: -13, jacket: '#e1231a', yoke: '#23408f', pants: '#b98552', hat: '#12151c', cheer: 1 },
    { x: 15, jacket: '#1c2438', yoke: '#8a93a8', pants: '#1c2438', hat: '#12151c', cheer: 2 },
    { x: 42, jacket: '#8f1d2c', yoke: '#1c2438', pants: '#3b4461', hat: '#12151c', cheer: 0 },
  ],
]

const crowd = (people) => ({
  bounds: [-66, -72, 66, 8],
  draw(ctx) {
    people.forEach((person, i) => drawPerson(ctx, { ...person, y: (i % 2) * -6 }))
  },
})

const finish = {
  // the club's own banner from the sports ground, over the finish line
  bounds: [-226, -152, 230, 10],
  draw(ctx) {
    for (const s of [-1, 1]) {
      line(ctx, '#8c97b5', 9, s * 212, 0, s * 212, -140)
      line(ctx, '#5f6a85', 3, s * 212 + 3, 0, s * 212 + 3, -140)
      blob(ctx, '#ff6a2b', s * 212, -144, 6)
    }
    rounded(ctx, INK, -206, -140, 412, 74, 3)
    poly(
      ctx,
      SNOW,
      -206,
      -140,
      -190,
      -146,
      -90,
      -143,
      30,
      -148,
      150,
      -143,
      206,
      -146,
      208,
      -138,
      140,
      -140,
      20,
      -139,
      -100,
      -140,
    )
    drawBoot(ctx, -190, -132, 60, SNOW)
    drawWordmark(ctx, -118, -121, 306, SNOW)
    for (const s of [-1, 1])
      for (const y of [-130, -78]) line(ctx, '#aab4c8', 2, s * 206, y, s * 212, y)
  },
}

const starthut = {
  bounds: [-92, -112, 96, 10],
  draw(ctx) {
    // a start gate with the altitude board, everything else would be a race
    for (const s of [-1, 1]) {
      line(ctx, '#7a5344', 9, s * 62, 0, s * 62, -92)
      line(ctx, '#543a37', 3, s * 62 + 3, 0, s * 62 + 3, -92)
    }
    rounded(ctx, INK, -80, -98, 160, 42, 4)
    poly(ctx, SNOW, -80, -98, -70, -106, -20, -103, 40, -108, 80, -101, 82, -96, 20, -97, -50, -96)
    label(ctx, '2255 m', 0, -69, 26, '#ffb52e')
  },
  lights(ctx) {
    label(ctx, '2255 m', 0, -69, 26, '#ffb52e')
  },
}

const summit = {
  bounds: [-40, -124, 44, 12],
  draw(ctx) {
    poly(ctx, '#7f89a6', -34, 6, -20, -14, 0, -20, 4, 8)
    poly(ctx, '#59627f', 4, 8, 0, -20, 20, -14, 36, 6)
    poly(ctx, SNOW, -22, -12, -2, -24, 20, -14, 8, -13, 0, -7, -10, -11)
    line(ctx, '#8a5a3c', 6, 0, -16, 0, -112)
    line(ctx, '#5e3d36', 2, 2, -16, 2, -112)
    line(ctx, '#8a5a3c', 6, -24, -88, 24, -88)
    poly(ctx, SNOW, -24, -91, -10, -95, 20, -94, 24, -91)
  },
}

const camp = {
  // Après-Ski in Chestehouz: fire instead of a hut. The flames are drawn live.
  bounds: [-66, -62, 68, 14],
  draw(ctx) {
    blob(ctx, '#b9a7b4', 0, 4, 30, 8)
    drawPerson(ctx, {
      x: -46,
      y: -8,
      jacket: '#1c2438',
      yoke: '#8a93a8',
      pants: '#1c2438',
      hat: '#12151c',
    })
    drawPerson(ctx, {
      x: 46,
      y: -8,
      jacket: '#d07a1e',
      yoke: '#1c2438',
      pants: '#1c2438',
      hat: '#e1231a',
      cheer: 1,
    })
    line(ctx, '#5e3d36', 7, -18, 4, 14, -5)
    line(ctx, '#7a5344', 7, 18, 4, -14, -5)
    rounded(ctx, '#7a5344', -62, 0, 28, 8, 3)
    poly(ctx, SNOW, -62, 0, -56, -3, -38, -3, -34, 1)
  },
}

/* --- People building the jump -------------------------------------------- */

const shoveller = {
  bounds: [-34, -54, 44, 8],
  draw(ctx) {
    // bent over, orange and navy jacket, yellow shovel
    ctx.lineCap = 'round'
    line(ctx, '#1c2438', 8, -7, 0, -5, -17)
    line(ctx, '#1c2438', 8, 5, 0, 1, -17)
    line(ctx, '#d07a1e', 15, -3, -20, 8, -32)
    line(ctx, '#1c2438', 8, 0, -24, 8, -32)
    blob(ctx, '#12151c', 15, -40, 7)
    line(ctx, '#7a5344', 3, 4, -22, 32, -6)
    poly(ctx, PISTE.yellow, 28, -12, 40, -5, 34, 2, 24, -3)
    line(ctx, '#d07a1e', 5, 8, -30, 14, -17)
    blob(ctx, SNOW, 35, -8, 6, 4)
  },
}

const helper = {
  bounds: [-24, -58, 26, 8],
  draw(ctx) {
    drawPerson(ctx, {
      x: 0,
      y: 0,
      jacket: '#1c2438',
      yoke: '#1c2438',
      pants: '#b98552',
      hat: '#12151c',
    })
    blob(ctx, SNOW_SHADE, -13, -23, 9, 6)
    blob(ctx, SNOW, -14, -25, 8, 5.4)
  },
}

const stuckSkis = {
  bounds: [-14, -70, 18, 6],
  draw(ctx) {
    ctx.lineCap = 'round'
    line(ctx, '#d6e043', 5, -6, 0, -8, -60)
    line(ctx, '#12151c', 2.4, -6.4, -8, -7.6, -44)
    line(ctx, '#e1231a', 5, 7, 0, 9, -64)
    line(ctx, SNOW, 2, 7.4, -12, 8.6, -52)
  },
}

/* --- Flat on the snow ------------------------------------------------------ */

const drift = {
  bounds: [-78, -20, 78, 20],
  draw(ctx) {
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(-76, 6)
    ctx.bezierCurveTo(-40, -20, 34, -22, 76, 2)
    ctx.bezierCurveTo(40, -8, -30, -8, -76, 6)
    ctx.fill()
  },
}

const mogul = {
  bounds: [-28, -14, 28, 16],
  draw(ctx) {
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(-24, 0)
    ctx.bezierCurveTo(-16, 18, 18, 18, 25, -1)
    ctx.bezierCurveTo(14, 8, -12, 8, -24, 0)
    ctx.fill()
  },
}

export const SPRITES = {
  fir0: fir(104, 31, 4, 3),
  fir1: fir(88, 33, 3, 5),
  fir2: fir(118, 30, 5, 9),
  bare0: bareTree(112, 5, 4, 8),
  bare1: bareTree(98, 5, 11, 7),
  oak: bareTree(250, 6, 21, 24),
  rock0: rock(0),
  rock1: rock(1),
  gatered: gate('red'),
  gateblue: gate('blue'),
  poleblue0: pole('blue', false),
  poleblue1: pole('blue', true),
  polered0: pole('red', false),
  polered1: pole('red', true),
  poleblack0: pole('black', false),
  poleblack1: pole('black', true),
  poleyellow0: pole('yellow', false),
  poleyellow1: pole('yellow', true),
  signblue: stageSign('blue'),
  signred: stageSign('red'),
  signblack: stageSign('black'),
  signyellow: stageSign('yellow'),
  ad: board(['Ufnahmegsuech:', '7 Stück'], 124, '#ffffff', INK),
  roadsign: board(['Halber Skilift'], 116, PISTE.yellow, INK),
  cannon,
  rampsmall: ramp(46, 58, 17, PISTE.blue, false),
  rampmedium: ramp(50, 70, 23, PISTE.red, false),
  rampbig: ramp(56, 86, 32, PISTE.red, false),
  rampshovelled: ramp(56, 86, 32, PISTE.red, true),
  can,
  beer,
  beanie,
  ...Object.fromEntries(GNOMES.map((colours, i) => [`gnome${i}`, gnome(colours)])),
  groomer,
  carright: car(1),
  carleft: car(-1),
  carfront: carFront,
  house0: house(HOUSES[0]),
  house1: house(HOUSES[1]),
  house2: house(HOUSES[2]),
  barn,
  church,
  chapel,
  hut,
  lamp0: lamp(1),
  lamp1: lamp(-1),
  trough,
  crowd0: crowd(CROWD[0]),
  crowd1: crowd(CROWD[1]),
  finish,
  starthut,
  summit,
  camp,
  shoveller,
  helper,
  stuckskis: stuckSkis,
  drift,
  mogul,
}

// Reflective tape, floodlights, wishful thinking: what matters stays readable after dark
for (const name of Object.keys(SPRITES)) {
  if (
    /^(gate|pole|sign|gnome|crowd|can$|beer|beanie|ad$|roadsign|finish|trough|camp|shoveller|helper)/.test(
      name,
    )
  ) {
    SPRITES[name].lights ??= SPRITES[name].draw
  }
}

/** Which drawing belongs to an object of the course. */
export function spriteName(o) {
  switch (o.kind) {
    case 'fir':
      return `fir${Math.floor(Math.abs(o.x * 7 + o.y)) % 3}`
    case 'bare':
      return `bare${Math.floor(Math.abs(o.x * 7 + o.y)) % 2}`
    case 'rock':
      return `rock${o.flip ? 1 : 0}`
    case 'gate':
      return `gate${o.gate.colour}`
    case 'pole':
      return `pole${o.colour}${o.side > 0 ? 1 : 0}`
    case 'stagesign':
      return `sign${o.colour}`
    case 'ramp':
      return o.shovelled ? 'rampshovelled' : `ramp${o.size}`
    case 'gnome':
      return `gnome${o.index}`
    case 'house':
      return `house${o.variant}`
    case 'lamp':
      return `lamp${o.flip ? 1 : 0}`
    case 'crowd':
      return `crowd${o.variant}`
    default:
      return o.kind
  }
}
