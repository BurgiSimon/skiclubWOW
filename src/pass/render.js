// Draws the pass on a canvas and turns it into a PNG. Loaded on demand (JoinSection.vue).
import { BOOT_PATH } from '@/components/brand/brand-paths.js'
import { club } from '@/data/club.js'
import { CARD_PATH, FOIL, FONTS, H, passOps, RADIUS, SLOPES, SLOT, slopeY, W } from './layout.js'
import { widthOf } from './metrics.js'
import { byId, cleanName, KINDS, NAME_FALLBACK } from './options.js'

const INK = '#0b1020'
const RED = '#e1231a'

const fontOf = (role, size, weight) => {
  const { family, weight: normal, stretch } = FONTS[role]
  return `${weight ?? normal} ${stretch[1]} ${size}px ${family}`
}

/** Canvas text silently falls back to a system font unless the faces are loaded beforehand. */
async function loadFonts(name) {
  if (!document.fonts?.load) return
  const samples = [
    ['wide', undefined, `${name}Pg1`],
    ['text', 600, 'Aü–'],
    ['text', 700, 'Aü–'],
    ['text', 800, 'Aü–'],
    ['hand', undefined, 'Logo'],
    ['led', undefined, 'SCK-19'],
  ]
  await Promise.allSettled(
    samples.map(([role, weight, text]) => document.fonts.load(fontOf(role, 40, weight), text)),
  )
  await document.fonts.ready
}

/* --- Operations → canvas ---------------------------------------------------- */

function drawText(ctx, op) {
  ctx.font = fontOf(op.font, op.size, op.weight)
  ctx.fillStyle = op.fill
  ctx.textBaseline = 'alphabetic'
  ctx.direction = 'ltr'
  ctx.textAlign = 'left'
  const tracking = (op.tracking ?? 0) * op.size
  const native = 'letterSpacing' in ctx
  if (native) ctx.letterSpacing = `${tracking}px`
  const latin = /^[\u0020-\u024f\u2010-\u2026]*$/.test(op.value)
  if (tracking && !native && latin) {
    // Older Safari: set the letters one by one (only where letters don't join up)
    let x = op.x
    for (const char of op.value) {
      ctx.fillText(char, x, op.y)
      x += ctx.measureText(char).width + tracking
    }
    return
  }
  const shift = op.anchor === 'middle' ? ctx.measureText(op.value).width / 2 : 0
  ctx.fillText(op.value, op.x - shift, op.y)
  if (native) ctx.letterSpacing = '0px'
}

function drawOp(ctx, op) {
  if (op.type === 'text') {
    drawText(ctx, op)
  } else if (op.type === 'image') {
    ctx.drawImage(op.photo.source, op.x, op.y, op.w, op.h)
  } else if (op.type === 'path') {
    const path = new Path2D(op.d)
    if (op.fill) {
      ctx.fillStyle = op.fill
      ctx.fill(path, op.rule ?? 'nonzero')
    }
    if (op.stroke) {
      ctx.strokeStyle = op.stroke
      ctx.lineWidth = op.width
      ctx.setLineDash(op.dash ?? [])
      ctx.stroke(path)
    }
  } else {
    ctx.save()
    if (op.move) ctx.translate(...op.move)
    if (op.deg) ctx.rotate((op.deg * Math.PI) / 180)
    if (op.scale) ctx.scale(op.scale, op.scale)
    if (op.clip) ctx.clip(new Path2D(op.clip))
    for (const item of op.items) drawOp(ctx, item)
    ctx.restore()
  }
}

/** The hologram, frozen in good light */
function drawFoil(ctx) {
  const { x, y, r } = FOIL
  ctx.save()
  ctx.translate(x, y)
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  const colors = ['#ff9ec4', '#ffe58a', '#9df7c1', '#8fd8ff', '#c5a6ff', '#ff9ec4']
  const rainbow = ctx.createConicGradient
    ? ctx.createConicGradient(-Math.PI / 2, 0, 0)
    : ctx.createLinearGradient(-r, -r, r, r)
  colors.forEach((color, i) => rainbow.addColorStop(i / (colors.length - 1), color))
  ctx.fillStyle = rainbow
  ctx.fill()
  ctx.save()
  ctx.clip()
  ctx.fillStyle = 'rgb(255 255 255 / 0.55)'
  for (let deg = 0; deg < 360; deg += 10) {
    const a = ((deg - 90) * Math.PI) / 180
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.arc(0, 0, r, a, a + (4 * Math.PI) / 180)
    ctx.fill()
  }
  ctx.restore()
  ctx.beginPath()
  ctx.arc(0, 0, r - 2, 0, Math.PI * 2)
  ctx.lineWidth = 4
  ctx.setLineDash([])
  ctx.strokeStyle = 'rgb(255 255 255 / 0.75)'
  ctx.stroke()
  const scale = (r * 1.2) / 173
  ctx.scale(scale, scale)
  ctx.translate(-91.5, -92.5)
  ctx.globalAlpha = 0.82
  ctx.fillStyle = INK
  ctx.fill(new Path2D(BOOT_PATH))
  ctx.restore()
}

/** Draws the card in its own units; the hole stays transparent. */
function drawCard(ctx, state) {
  ctx.save()
  ctx.lineJoin = 'miter'
  ctx.clip(new Path2D(CARD_PATH), 'evenodd')
  for (const op of passOps(state)) drawOp(ctx, op)
  drawFoil(ctx)
  const sheen = ctx.createLinearGradient(330, 0, 700, 150)
  const stops = [0, 0, 0.35, 0.28, 0.54, 0.06, 0.65, 0.2, 1, 0]
  for (let i = 0; i < stops.length; i += 2) {
    sheen.addColorStop(stops[i], `rgb(255 255 255 / ${stops[i + 1]})`)
  }
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, W, H)
  ctx.restore()
}

function canvasOf(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return [canvas, canvas.getContext('2d')]
}

function toBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('PNG export failed'))),
      'image/png',
    )
  })
}

/* --- Formats ----------------------------------------------------------------- */

const PASS_SCALE = 2.4

function passCanvas(state) {
  const [canvas, ctx] = canvasOf(W * PASS_SCALE, H * PASS_SCALE)
  ctx.scale(PASS_SCALE, PASS_SCALE)
  drawCard(ctx, state)
  return canvas
}

/** Wavy ribbon with the club's name, from the top edge down to the hole of the card */
function drawLanyard(ctx, x, bottom) {
  const width = 58
  ctx.save()
  ctx.fillStyle = 'rgb(90 8 2 / 0.35)'
  ctx.fillRect(x - width / 2 + 10, 0, width, bottom - 50)
  ctx.fillStyle = INK
  ctx.fillRect(x - width / 2, 0, width, bottom - 56)
  ctx.translate(x, 0)
  ctx.rotate(Math.PI / 2)
  ctx.font = fontOf('text', 27, 800)
  ctx.fillStyle = '#fff'
  ctx.textBaseline = 'middle'
  // Set from the hook upwards, so that no word is cut off just above it
  for (let y = bottom - 474; y > -380; y -= 380) {
    ctx.fillText('Skiclub Kestenholz', y, 1)
    ctx.save()
    ctx.translate(y + 300, 0)
    ctx.scale(0.22, 0.22)
    ctx.translate(-91.5, -92.5)
    ctx.fill(new Path2D(BOOT_PATH))
    ctx.restore()
  }
  ctx.restore()
}

/** Metal hook that goes through the hole */
function drawHook(ctx, x, y) {
  ctx.save()
  ctx.translate(x, y)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.fillStyle = '#c8d2de'
  ctx.strokeStyle = INK
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.roundRect(-38, -84, 76, 34, 6)
  ctx.fill()
  ctx.stroke()
  ctx.lineWidth = 17
  ctx.beginPath()
  ctx.roundRect(-24, -50, 48, 74, 22)
  ctx.stroke()
  ctx.strokeStyle = '#dfe6ee'
  ctx.lineWidth = 8
  ctx.stroke()
  ctx.restore()
}

const RIDGE_FAR =
  '0 700 60 610 104 640 188 470 236 520 300 404 352 470 398 440 470 566 560 640 640 560 700 600 ' +
  '792 420 838 462 900 330 948 420 990 396 1080 560'
const RIDGE_NEAR =
  '0 960 70 850 130 900 214 760 300 850 420 960 560 1090 690 1010 780 880 850 930 948 740 1010 830 1080 780'

function fillRidge(ctx, points, color) {
  const n = points.split(' ').map(Number)
  ctx.beginPath()
  ctx.moveTo(0, 1920)
  for (let i = 0; i < n.length; i += 2) ctx.lineTo(n[i], n[i + 1])
  ctx.lineTo(1080, 1920)
  ctx.fillStyle = color
  ctx.fill()
}

/** Instagram story, 1080 × 1920. Text stays clear of the app's own bars at top and bottom. */
function storyCanvas(state) {
  const [canvas, ctx] = canvasOf(1080, 1920)
  const kind = byId(KINDS, state.kind)
  const slope = SLOPES[state.level]

  ctx.fillStyle = RED
  ctx.fillRect(0, 0, 1080, 1920)
  fillRidge(ctx, RIDGE_FAR, '#cf1c13')
  fillRidge(ctx, RIDGE_NEAR, '#b81710')

  // The run from the pass, as the foreground
  const snowY = (x) => 1240 + (slopeY(slope, x / 1.08) - 404) * 0.72
  ctx.beginPath()
  ctx.moveTo(0, 1920)
  for (let x = 0; x <= 1080; x += 6) ctx.lineTo(x, snowY(x))
  ctx.lineTo(1080, 1920)
  ctx.fillStyle = '#fff'
  ctx.fill()
  // One long descent with short turns, down to the club's name
  ctx.strokeStyle = '#c9d8e8'
  ctx.lineWidth = 9
  for (const offset of [0, 26]) {
    ctx.beginPath()
    for (let x = -10; x <= 1090; x += 6) {
      const y = snowY(x) + 58 + offset + 15 * Math.sin(x / 36)
      if (x < 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  // Boot as a watermark in the snow, where the app puts its reply bar
  ctx.save()
  ctx.translate(596, 1486)
  ctx.scale(2.6, 2.6)
  ctx.fillStyle = '#e4edf6'
  ctx.fill(new Path2D(BOOT_PATH))
  ctx.restore()

  const centerX = 540
  const top = 500
  drawLanyard(ctx, centerX, top + 36)
  ctx.save()
  // The card hangs from its hole
  ctx.translate(centerX, top)
  ctx.rotate((-5 * Math.PI) / 180)
  ctx.scale(0.95, 0.95)
  ctx.translate(-W / 2, -SLOT.y)
  ctx.save()
  ctx.shadowColor = 'rgb(60 4 0 / 0.55)'
  ctx.shadowBlur = 70
  ctx.shadowOffsetY = 42
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.roundRect(4, 4, W - 8, H - 8, RADIUS)
  ctx.fill()
  ctx.restore()
  drawCard(ctx, state)
  // The hole shows what is behind the card: shade, then the hook
  ctx.fillStyle = '#7d0f09'
  ctx.beginPath()
  ctx.roundRect(SLOT.x, SLOT.y, SLOT.w, SLOT.h, SLOT.h / 2)
  ctx.fill()
  ctx.restore()
  drawHook(ctx, centerX, top + 4)

  const lines = kind.story
  const size = Math.min(150, ...lines.map((l) => 960 / widthOf(l, -0.04)))
  ctx.fillStyle = INK
  ctx.textBaseline = 'alphabetic'
  lines.forEach((value, i) => {
    drawText(ctx, {
      value,
      x: 60,
      y: 1440 + i * size,
      size,
      font: 'wide',
      tracking: -0.04,
      fill: i ? RED : INK,
    })
  })
  drawText(ctx, {
    value: `@${club.contact.instagram}`,
    x: 62,
    y: 1540 + size,
    size: 40,
    font: 'text',
    weight: 700,
    fill: INK,
  })
  return canvas
}

/* --- Public ------------------------------------------------------------------ */

const slug = (name) =>
  cleanName(name)
    .normalize('NFD')
    .replace(/[^\w -]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .toLowerCase()

/**
 * Renders the pass as a PNG file.
 * @param state  what SkiPass.vue gets as `pass`; `photo.source` is a canvas or image
 * @param format 'pass' (2400 × 1512, transparent corners) or 'story' (1080 × 1920)
 */
export async function renderPass(state, format = 'pass') {
  await loadFonts(cleanName(state.name) || NAME_FALLBACK)
  const canvas = format === 'story' ? storyCanvas(state) : passCanvas(state)
  const blob = await toBlob(canvas)
  const who = slug(state.name) || 'gsuech'
  return new File([blob], `skiclub-${format}-${who}.png`, { type: 'image/png' })
}
