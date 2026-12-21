// Kestenholz at night, seen from the fields: the flat ridge of the Jura with its limestone cliff,
// the village with the church, the big oak and the hut. Everything is painted in "world" units
// around the church (x = 0) and the edge of the field (y = 0, down is towards the viewer).
//
// One light: the moon stands behind the ridge. So roofs and crests get a bright edge, walls stay
// dark, shadows fall towards us – and the windows are the only warm colour.

import { clamp, line, mix, poly, radial, seeded, tint, vertical } from './brush.js'

const NIGHT = '#0b1838'
const SKY_TOP = '#071029'
const SKY_LOW = '#3f74b8'
const WALL = '#1d3468'
const WALL_DARK = '#13244e'
const PLASTER = '#35548f'
const SNOW_LIT = '#e6f0fa'
const SNOW = '#a4c1e4'
const SNOW_SHADE = '#6289bf'
const WINDOW = '#ffc25c'
const WINDOW_OFF = '#0d1c42'

// Where the moon stands depends on the layout (between church and signpost), see paintNight()
let moonX = 172

/* --- Sky and ridge -------------------------------------------------------- */

const crest = (x) =>
  -150 -
  16 * Math.sin(x * 0.0026 + 0.4) -
  7 * Math.sin(x * 0.0091 + 1.7) -
  3 * Math.sin(x * 0.031) +
  // the gap in the first chain, left of the village
  104 * Math.exp(-(((x + 505) / 62) ** 2))

const farCrest = (x) => -146 - 22 * Math.sin(x * 0.0034 + 2.6) - 5 * Math.sin(x * 0.013)

function paintSky(ctx, view, random) {
  const { left, right, top } = view
  ctx.fillStyle = vertical(ctx, top, 0, [
    [0, SKY_TOP],
    [0.35, NIGHT],
    [0.68, '#17356f'],
    [1, SKY_LOW],
  ])
  ctx.fillRect(left, top, right - left, -top + 2)

  const area = (right - left) * -top
  const count = clamp(Math.round(area / 4200), 40, 190)
  for (let i = 0; i < count; i++) {
    const x = left + random() * (right - left)
    const y = top + random() ** 1.25 * (-top - 170)
    const r = 0.45 + random() ** 4 * 1.15
    ctx.fillStyle = tint('#eaf2fb', 0.35 + random() * 0.6)
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  const moonY = crest(moonX) - 14
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  ctx.fillStyle = radial(ctx, moonX, moonY, 430, [
    [0, tint('#a9c6e3', 0.62)],
    [0.2, tint('#7fa8dc', 0.36)],
    [0.55, tint('#3f74b8', 0.14)],
    [1, tint('#3f74b8', 0)],
  ])
  ctx.fillRect(moonX - 430, moonY - 430, 860, 860)
  ctx.restore()
  ctx.fillStyle = '#f3f7fc'
  ctx.beginPath()
  ctx.arc(moonX, moonY, 47, 0, Math.PI * 2)
  ctx.fill()
  // the seas: three flat, slightly darker patches
  ctx.save()
  ctx.clip()
  ctx.fillStyle = tint('#a9c6e3', 0.42)
  for (const [dx, dy, rx, ry] of [
    [-16, -20, 14, 10],
    [6, -26, 9, 6],
    [-22, 0, 10, 13],
    [18, -12, 7, 9],
  ]) {
    ctx.beginPath()
    ctx.ellipse(moonX + dx, moonY + dy, rx, ry, 0.4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function ridgeShape(ctx, view, height) {
  ctx.beginPath()
  ctx.moveTo(view.left - 4, 6)
  for (let x = view.left - 4; x <= view.right + 4; x += 3) ctx.lineTo(x, height(x))
  ctx.lineTo(view.right + 4, 6)
  ctx.closePath()
}

function paintRidge(ctx, view, random) {
  const { left, right } = view

  ridgeShape(ctx, view, farCrest)
  ctx.fillStyle = vertical(ctx, -175, -20, [
    [0, '#2c5a9f'],
    [1, '#4a80c2'],
  ])
  ctx.fill()

  ridgeShape(ctx, view, crest)
  ctx.fillStyle = vertical(ctx, -175, 0, [
    [0, '#12295a'],
    [0.55, '#1b3d7c'],
    [1, '#356cae'],
  ])
  ctx.fill()

  // Forest with snow in it: short vertical strokes, dense at the top, thinning out downhill
  ctx.save()
  ctx.clip()
  // a handful of ready-made shades: building thousands of colour strings would take longer
  // than painting them
  const shades = (hex, max) => Array.from({ length: 12 }, (_, i) => tint(hex, ((i + 1) / 12) * max))
  const snowShades = shades('#8db3e0', 0.42)
  const darkShades = shades('#0b1838', 0.5)
  const pick = (list, alpha, max) => list[clamp(Math.round((alpha / max) * 12) - 1, 0, 11)]
  const strokes = Math.round((right - left) * 5.2)
  for (let i = 0; i < strokes; i++) {
    const x = left + random() * (right - left)
    const depth = random() ** 1.3
    const base = crest(x)
    const y = base + depth * -base * 0.86
    const h = 2.5 + random() * 4
    const fold = 0.5 + 0.5 * Math.sin(x * 0.021 + y * 0.03 + Math.sin(x * 0.006) * 3)
    const snowy = random() < 0.2 + 0.32 * fold
    ctx.fillStyle = snowy
      ? pick(snowShades, 0.1 + 0.3 * (1 - depth) * fold, 0.42)
      : pick(darkShades, 0.12 + 0.36 * (1 - depth) * (1 - fold * 0.6), 0.5)
    ctx.fillRect(x, y, 0.9 + random() * 0.8, h)
  }

  // Limestone cliff below the crest
  for (let x = -352; x < -196; x += 2.4) {
    const t = (x + 352) / 156
    const envelope = Math.sin(t * Math.PI) ** 0.6
    const y = crest(x) + 30 - 11 * t + 3 * Math.sin(t * 9) + random() * 6
    const h = (8 + random() * 15) * envelope
    ctx.fillStyle = tint('#a9c6e3', 0.16 + random() * 0.3)
    ctx.fillRect(x, y, 2.1, h)
    if (random() < 0.3) {
      ctx.fillStyle = tint('#0b1838', 0.45)
      ctx.fillRect(x, y + h * 0.2, 0.7, h * 0.8)
    }
  }
  ctx.restore()

  // Trees on the crest, with the moon behind them
  ctx.fillStyle = '#12295a'
  for (let x = left; x < right; x += 2.2 + random() * 3.4) {
    const h = 2 + random() * 5.5
    poly(ctx, [
      [x - 1.6, crest(x) + 2],
      [x, crest(x) - h],
      [x + 1.6, crest(x) + 2],
    ])
    ctx.fill()
  }
  ctx.save()
  ctx.beginPath()
  for (let x = moonX - 330; x <= moonX + 330; x += 3) {
    const y = crest(x) - 1
    if (x === moonX - 330) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  const rim = ctx.createLinearGradient(moonX - 330, 0, moonX + 330, 0)
  rim.addColorStop(0, tint('#dde9f4', 0))
  rim.addColorStop(0.5, tint('#dde9f4', 0.85))
  rim.addColorStop(1, tint('#dde9f4', 0))
  ctx.strokeStyle = rim
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.restore()

  // The famous fog of the Gäu lies at the foot of the mountain
  ctx.fillStyle = vertical(ctx, -74, 0, [
    [0, tint('#7fa8dc', 0)],
    [0.7, tint('#8db3e0', 0.42)],
    [1, tint('#a9c6e3', 0.6)],
  ])
  ctx.fillRect(left, -74, right - left, 76)
  for (let i = 0; i < 16; i++) {
    const x = left + random() * (right - left)
    const w = 130 + random() * 260
    const y = -14 - random() * 34
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, 0.045)
    ctx.fillStyle = radial(ctx, 0, 0, w, [
      [0, tint('#c6daf0', 0.32)],
      [1, tint('#c6daf0', 0)],
    ])
    ctx.fillRect(-w, -w, 2 * w, 2 * w)
    ctx.restore()
  }
}

/* --- Field ---------------------------------------------------------------- */

/** The field is flat. Officially. These few units are all the vertical drop there is. */
export const fieldY = (view, x, v) =>
  v * view.field +
  (Math.sin(x * 0.0021 + 1.3) * 0.6 + Math.sin(x * 0.0052 + 0.2) * 0.4) * (1.5 + v * 11)

function paintField(ctx, view, random) {
  const { left, right, field } = view
  const bottom = field + 60

  ctx.beginPath()
  ctx.moveTo(left, bottom)
  for (let x = left; x <= right + 8; x += 8) ctx.lineTo(x, fieldY(view, x, 0) - 1)
  ctx.lineTo(right + 8, bottom)
  ctx.closePath()
  ctx.fillStyle = vertical(ctx, 0, bottom, [
    [0, '#a9c6e6'],
    [0.16, '#7ea4d6'],
    [0.5, '#5480bb'],
    [1, '#37609f'],
  ])
  ctx.fill()
  ctx.save()
  ctx.clip()

  // Moonlight on the snow, straight towards us
  ctx.save()
  ctx.translate(moonX, 0)
  ctx.scale(1, 0.62)
  ctx.fillStyle = radial(ctx, 0, 0, 470, [
    [0, tint('#ffffff', 0.62)],
    [0.35, tint('#dceafa', 0.3)],
    [1, tint('#dceafa', 0)],
  ])
  ctx.fillRect(-470, -470, 940, 940)
  ctx.restore()

  // Wind-blown surface: long flat strokes
  for (let i = 0; i < 420; i++) {
    const v = random()
    const x = left + random() * (right - left)
    const w = 14 + random() * 70 * (0.4 + v)
    const light = random() < 0.5
    ctx.beginPath()
    ctx.moveTo(x, fieldY(view, x, v))
    ctx.quadraticCurveTo(
      x + w / 2,
      fieldY(view, x + w / 2, v) - 1.5 - v * 2,
      x + w,
      fieldY(view, x + w, v),
    )
    ctx.strokeStyle = light ? tint('#ffffff', 0.05 + 0.09 * v) : tint('#123a78', 0.06 + 0.1 * v)
    ctx.lineWidth = 0.6 + v * 1.6
    ctx.stroke()
  }
  ctx.restore()
}

/** Shadow of something `w` wide and `h` high at (x, y), away from the moon and towards us. */
function shadow(ctx, x, y, w, h, tip = 0.5) {
  const lean = clamp((x + w / 2 - moonX) * 0.0016, -0.9, 0.9)
  const reach = h * 0.62
  const gradient = vertical(ctx, y, y + reach, [
    [0, tint('#0f2a5c', 0.62)],
    [1, tint('#0f2a5c', 0.04)],
  ])
  poly(
    ctx,
    [
      [x, y - 1],
      [x + w, y - 1],
      [x + w * (0.5 + tip / 2) + lean * reach, y + reach],
      [x + w * (0.5 - tip / 2) + lean * reach, y + reach],
    ],
    gradient,
  )
}

/* --- Houses --------------------------------------------------------------- */

function win(ctx, lights, x, y, w, h, state) {
  ctx.fillStyle = WINDOW_OFF
  ctx.fillRect(x, y, w, h)
  if (state === 'on') {
    ctx.fillStyle = vertical(ctx, y, y + h, [
      [0, '#ffe2a0'],
      [1, WINDOW],
    ])
    ctx.fillRect(x, y, w, h)
  }
  if (state !== 'off') lights.push({ x, y, w, h, blinks: state === 'blinks' })
  ctx.fillStyle = state === 'on' ? tint('#5b3410', 0.85) : tint('#35548f', 0.7)
  ctx.fillRect(x + w / 2 - 0.35, y, 0.7, h)
  ctx.fillRect(x, y + h * 0.42, w, 0.7)
  // snow on the sill
  ctx.fillStyle = tint(SNOW, 0.9)
  ctx.fillRect(x - 0.8, y + h, w + 1.6, 1.1)
}

/** Snow lying on a roof: a flat colour field with a soft, slightly irregular eave. */
function snowRoof(ctx, random, corners, light, dark) {
  const [a, b, c, d] = corners // eave left, ridge left, ridge right, eave right
  ctx.beginPath()
  ctx.moveTo(...a)
  ctx.lineTo(...b)
  ctx.lineTo(...c)
  ctx.lineTo(...d)
  const steps = Math.max(3, Math.round(Math.abs(d[0] - a[0]) / 9))
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    const x = d[0] + (a[0] - d[0]) * t
    const y = d[1] + (a[1] - d[1]) * t
    const px = d[0] + (a[0] - d[0]) * (t - 0.5 / steps)
    const py = d[1] + (a[1] - d[1]) * (t - 0.5 / steps)
    ctx.quadraticCurveTo(px, py + 2.2 + random() * 2.4, x, y + (i === steps ? 0 : random()))
  }
  ctx.closePath()
  ctx.fillStyle = vertical(ctx, Math.min(b[1], c[1]), Math.max(a[1], d[1]), [
    [0, light],
    [1, dark],
  ])
  ctx.fill()
}

function chimney(ctx, x, y, h) {
  ctx.fillStyle = WALL_DARK
  ctx.fillRect(x, y - h, 6, h + 5)
  ctx.fillStyle = tint('#5b7db5', 0.8)
  ctx.fillRect(x + 4.6, y - h, 1.4, h + 3)
  ctx.fillStyle = SNOW_LIT
  ctx.beginPath()
  ctx.ellipse(x + 3, y - h, 4.2, 2.2, 0, Math.PI, 0)
  ctx.fill()
}

function smoke(ctx, x, y, random) {
  for (let i = 0; i < 26; i++) {
    const t = i / 26
    const px = x + Math.sin(t * 5 + x) * 5 * t - t * 26
    const py = y - t * 62
    const r = 2 + t * 11
    ctx.fillStyle = radial(ctx, px, py, r, [
      [0, tint('#c6daf0', 0.2 * (1 - t) + 0.02 * random())],
      [1, tint('#c6daf0', 0)],
    ])
    ctx.fillRect(px - r, py - r, 2 * r, 2 * r)
  }
}

/**
 * Big farmhouse of the region, eaves side towards us: living quarters on one side, barn on the
 * other, one huge hipped roof over both.
 */
function farmhouse(ctx, house, lights, random) {
  const { x, y, w, wall, roof, windows, flip = false, fire = false } = house
  const over = 6
  const top = y - wall
  shadow(ctx, x - over, y, w + 2 * over, wall + roof, 0.62)

  ctx.fillStyle = vertical(ctx, top, y, [
    [0, WALL_DARK],
    [0.4, WALL],
    [1, mix(WALL, '#4a72b0', 0.35)],
  ])
  ctx.fillRect(x, top, w, wall)

  const living = w * 0.52
  const lx = flip ? x + w - living : x
  ctx.fillStyle = vertical(ctx, top, y, [
    [0, mix(PLASTER, NIGHT, 0.42)],
    [1, PLASTER],
  ])
  ctx.fillRect(lx, top, living, wall)

  // barn: boards and an arched gate
  const bx = flip ? x : x + living
  const barn = w - living
  ctx.fillStyle = tint('#0b1838', 0.35)
  for (let i = 3; i < barn; i += 3.6) ctx.fillRect(bx + i, top, 0.8, wall)
  const gate = Math.min(24, barn * 0.5)
  const gx = bx + barn / 2 - gate / 2
  const gh = wall * 0.7
  ctx.fillStyle = '#0a1533'
  ctx.beginPath()
  ctx.moveTo(gx, y)
  ctx.lineTo(gx, y - gh + 5)
  ctx.quadraticCurveTo(gx + gate / 2, y - gh - 4, gx + gate, y - gh + 5)
  ctx.lineTo(gx + gate, y)
  ctx.fill()

  const cols = windows[0].length
  const gap = living / cols
  windows.forEach((row, r) => {
    row.forEach((state, c) => {
      const wx = lx + gap * (c + 0.5) - 3.4
      const wy = top + 6 + r * ((wall - 6) / windows.length)
      win(ctx, lights, wx, wy, 6.8, 9, state)
    })
  })

  // roof
  const hip = w * 0.13
  const ridge = top - roof
  snowRoof(
    ctx,
    random,
    [
      [x - over, top + 3],
      [x + hip, ridge],
      [x + w - hip, ridge],
      [x + w + over, top + 3],
    ],
    SNOW,
    SNOW_SHADE,
  )
  // eave shadow on the wall
  ctx.fillStyle = vertical(ctx, top + 3, top + 10, [
    [0, tint('#071029', 0.7)],
    [1, tint('#071029', 0)],
  ])
  ctx.fillRect(x, top + 4.5, w, 6)
  line(
    ctx,
    [
      [x + hip - 1, ridge],
      [x + w - hip + 1, ridge],
      [x + w + over, top + 3],
    ],
    tint(SNOW_LIT, 0.95),
    1.5,
  )
  chimney(ctx, flip ? x + w - living * 0.55 : x + living * 0.45, ridge + 5, 11)
  if (fire) smoke(ctx, (flip ? x + w - living * 0.55 : x + living * 0.45) + 3, ridge - 9, random)
}

/** House with its gable towards us and the long side running back. dir 1: to the right. */
function gableHouse(ctx, house, lights, random) {
  const { x, y, gable, long, wall, roof, dir = 1, windows, fire = false } = house
  const X = (u) => x + u * dir
  const top = y - wall
  const back = y - long * 0.05
  const backTop = top + long * 0.025
  const apex = [X(gable / 2), top - roof]
  const apexBack = [X(gable / 2 + long * 0.94), top - roof + long * 0.03]
  const x0 = Math.min(X(0), X(gable + long))
  shadow(ctx, x0, y, gable + long, wall + roof, 0.5)

  // long side
  poly(
    ctx,
    [
      [X(gable), y],
      [X(gable), top],
      [X(gable + long), backTop],
      [X(gable + long), back],
    ],
    vertical(ctx, top, y, [
      [0, WALL_DARK],
      [1, mix(WALL, '#4a72b0', 0.2)],
    ]),
  )
  // gable
  poly(
    ctx,
    [[X(0), y], [X(0), top], apex, [X(gable), top], [X(gable), y]],
    vertical(ctx, top - roof, y, [
      [0, mix(PLASTER, NIGHT, 0.55)],
      [1, mix(PLASTER, '#5d86c0', 0.15)],
    ]),
  )

  windows.gable.forEach(([u, dy, state]) => win(ctx, lights, X(u) - 3.2, top + dy, 6.4, 8.4, state))
  windows.long.forEach((state, i) => {
    const u = gable + (long / windows.long.length) * (i + 0.5)
    win(ctx, lights, X(u) - 2.6, top + 7, 5.2, 8, state)
  })

  // the roof plane we see
  const over = 5
  const eave = [X(gable + over), top + 4]
  const eaveBack = [X(gable + long + over * 0.8), backTop + 3]
  if (dir === 1) snowRoof(ctx, random, [eave, apex, apexBack, eaveBack], SNOW, SNOW_SHADE)
  else snowRoof(ctx, random, [eaveBack, apexBack, apex, eave], SNOW, SNOW_SHADE)

  // the far plane shows only as a thick edge of snow along the gable
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  line(ctx, [[X(-over), top + 4.5], apex], '#c3d8ef', 4)
  line(ctx, [apex, [X(gable + over), top + 4.5]], '#c3d8ef', 4)
  line(
    ctx,
    [
      [X(-over), top + 7],
      [apex[0], apex[1] + 3.4],
      [X(gable + over), top + 7],
    ],
    tint('#071029', 0.55),
    1.4,
  )
  line(
    ctx,
    [
      [apex[0], apex[1] - 1.4],
      [apexBack[0], apexBack[1] - 0.6],
    ],
    SNOW_LIT,
    1.5,
  )
  chimney(ctx, X(gable / 2 + long * 0.45) - 3, apex[1] + long * 0.016 + 5, 10)
  if (fire) smoke(ctx, X(gable / 2 + long * 0.45), apex[1] - 10, random)
}

/** Small and far away: silhouette, snow, maybe one light. */
function farHouse(ctx, x, y, w, h, lit) {
  ctx.fillStyle = '#3c67a6'
  ctx.fillRect(x, y - h * 0.5, w, h * 0.5 + 2)
  poly(
    ctx,
    [
      [x - 2, y - h * 0.48],
      [x + w * 0.2, y - h],
      [x + w * 0.8, y - h],
      [x + w + 2, y - h * 0.48],
    ],
    '#b3cdea',
  )
  if (lit) {
    ctx.fillStyle = '#ffd58a'
    ctx.fillRect(x + w * lit, y - h * 0.36, 2.2, 3)
  }
}

/* --- Church --------------------------------------------------------------- */

// The real one, as it stands behind our founders on the photo at the sports ground: yellow tower,
// copper onion dome with a long needle, choir on the left, and next to it the chapel with the
// curved baroque gable.

const PLASTER_YELLOW = [
  [0, '#5f7096'],
  [0.45, '#a89f8c'],
  [1, '#f0cd8c'],
]

/** Copper onion on an eave of width `w` centred on x, standing on y. */
function onion(ctx, x, y, w, needle) {
  const side = (s) => {
    ctx.bezierCurveTo(
      x + s * w * 0.4,
      y - w * 0.04,
      x + s * w * 0.33,
      y - w * 0.12,
      x + s * w * 0.35,
      y - w * 0.2,
    )
    ctx.bezierCurveTo(
      x + s * w * 0.58,
      y - w * 0.44,
      x + s * w * 0.4,
      y - w * 0.82,
      x + s * w * 0.13,
      y - w * 1.02,
    )
    ctx.quadraticCurveTo(x + s * w * 0.03, y - w * 1.12, x, y - w * 1.42)
  }
  const outline = () => {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x - w * 0.55, y)
    side(-1)
    // back down on the other side
    ctx.moveTo(x, y)
    ctx.lineTo(x + w * 0.55, y)
    side(1)
    ctx.lineTo(x, y)
  }
  const copper = ctx.createLinearGradient(x - w * 0.5, 0, x + w * 0.5, 0)
  copper.addColorStop(0, '#17394f')
  copper.addColorStop(0.45, '#2f6d74')
  copper.addColorStop(0.8, '#69ada2')
  copper.addColorStop(1, '#b9ddd6')
  outline()
  ctx.fillStyle = copper
  ctx.fill()
  ctx.save()
  outline()
  ctx.clip()
  // seams of the copper sheets
  for (const u of [-0.3, -0.1, 0.1, 0.3]) {
    ctx.beginPath()
    ctx.moveTo(x + u * w * 0.9, y - w * 0.18)
    ctx.quadraticCurveTo(x + u * w * 1.5, y - w * 0.55, x + u * w * 0.2, y - w * 1.05)
    ctx.strokeStyle = tint('#0b1838', 0.35)
    ctx.lineWidth = w * 0.018
    ctx.stroke()
  }
  // snow on the shoulders, the copper looks out in between
  ctx.fillStyle = tint(SNOW_LIT, 0.9)
  for (const [from, to, foot] of [
    [-0.5, -0.12, 0.62],
    [0.02, 0.24, 0.84],
    [0.3, 0.5, 0.6],
  ]) {
    ctx.beginPath()
    ctx.moveTo(x + from * w, y - foot * w)
    ctx.quadraticCurveTo(
      x + ((from + to) / 2) * w,
      y - (foot - 0.1) * w,
      x + to * w,
      y - (foot + 0.1) * w,
    )
    ctx.quadraticCurveTo(x + to * w * 0.4, y - w * 1.02, x, y - w * 1.24)
    ctx.quadraticCurveTo(x + from * w * 0.7, y - w * 1.02, x + from * w, y - foot * w)
    ctx.fill()
  }
  ctx.restore()
  ctx.fillStyle = SNOW_LIT
  ctx.beginPath()
  ctx.roundRect(x - w * 0.57, y - w * 0.05, w * 1.14, w * 0.09, w * 0.04)
  ctx.fill()

  const tip = y - w * 1.38
  ctx.lineCap = 'round'
  line(
    ctx,
    [
      [x, tip + 3],
      [x, tip - needle],
    ],
    '#cfe0f3',
    w * 0.035,
  )
  ctx.fillStyle = '#ffd98f'
  ctx.beginPath()
  ctx.arc(x, tip - needle * 0.32, w * 0.065, 0, Math.PI * 2)
  ctx.fill()
  line(
    ctx,
    [
      [x - w * 0.09, tip - needle * 0.78],
      [x + w * 0.09, tip - needle * 0.78],
    ],
    '#cfe0f3',
    w * 0.035,
  )
}

/** Round-arched opening; returns its path for fill and clip. */
function arch(ctx, x, y, w, h) {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x, y - h + w / 2)
  ctx.arc(x + w / 2, y - h + w / 2, w / 2, Math.PI, 0)
  ctx.lineTo(x + w, y)
  ctx.closePath()
}

function church(ctx, lights, random) {
  const y = 7
  // long roofs first, the tower stands in front
  shadow(ctx, -62, y, 34, 214, 0.1)
  shadow(ctx, -106, y, 44, 66, 0.7)
  shadow(ctx, -30, y, 112, 106, 0.7)

  const churchWindow = (x, foot, w, h) => {
    arch(ctx, x, foot, w, h)
    ctx.fillStyle = vertical(ctx, foot - h, foot, [
      [0, '#e79a3f'],
      [1, '#ffd58a'],
    ])
    ctx.fill()
    ctx.fillStyle = tint('#5b3410', 0.7)
    ctx.fillRect(x + w / 2 - 0.3, foot - h, 0.6, h)
    for (let k = 1; k < 4; k++) ctx.fillRect(x, foot - k * (h / 4.4), w, 0.5)
    lights.push({ x, y: foot - h, w, h, blinks: false, soft: true })
  }

  // choir on the left, its end cut like half an octagon
  ctx.fillStyle = vertical(ctx, y - 40, y, [
    [0, '#4b5f8d'],
    [1, '#a99b83'],
  ])
  ctx.fillRect(-104, y - 40, 46, 40)
  ctx.fillStyle = tint('#0b1838', 0.4)
  ctx.fillRect(-104, y - 40, 13, 40)
  snowRoof(
    ctx,
    random,
    [
      [-109, y - 37],
      [-86, y - 66],
      [-58, y - 68],
      [-58, y - 37],
    ],
    SNOW,
    SNOW_SHADE,
  )
  line(
    ctx,
    [
      [-86, y - 66],
      [-58, y - 68],
    ],
    SNOW_LIT,
    1.5,
  )
  line(
    ctx,
    [
      [-86, y - 66],
      [-90, y - 38],
    ],
    tint(SNOW_LIT, 0.7),
    0.9,
  )
  churchWindow(-80, y - 9, 8, 22)

  // nave
  const nave = { x: -32, w: 112, wall: 46, roof: 58 }
  ctx.fillStyle = vertical(ctx, y - nave.wall, y, [
    [0, '#42568a'],
    [1, '#9d9484'],
  ])
  ctx.fillRect(nave.x, y - nave.wall, nave.w, nave.wall)
  const ridge = y - nave.wall - nave.roof
  snowRoof(
    ctx,
    random,
    [
      [nave.x - 4, y - nave.wall + 3],
      [nave.x - 4, ridge],
      [nave.x + nave.w - 3, ridge],
      [nave.x + nave.w + 5, y - nave.wall + 3],
    ],
    SNOW,
    SNOW_SHADE,
  )
  line(
    ctx,
    [
      [nave.x, ridge],
      [nave.x + nave.w - 3, ridge],
      [nave.x + nave.w + 5, y - nave.wall + 3],
    ],
    SNOW_LIT,
    1.7,
  )
  ctx.fillStyle = vertical(ctx, y - nave.wall + 3, y - nave.wall + 11, [
    [0, tint('#071029', 0.65)],
    [1, tint('#071029', 0)],
  ])
  ctx.fillRect(nave.x, y - nave.wall + 4.5, nave.w, 7)
  for (let i = 0; i < 4; i++) churchWindow(nave.x + 20 + i * 23, y - 9, 8, 24)

  // tower, lit from below like every village church that is proud of itself
  const t = { x: -62, w: 33, h: 136 }
  const cx = t.x + t.w / 2
  const top = y - t.h
  ctx.fillStyle = vertical(ctx, top, y, PLASTER_YELLOW)
  ctx.fillRect(t.x, top, t.w, t.h)
  const across = ctx.createLinearGradient(t.x, 0, t.x + t.w, 0)
  across.addColorStop(0, tint('#0b1838', 0.5))
  across.addColorStop(0.55, tint('#0b1838', 0.08))
  across.addColorStop(1, tint('#ffffff', 0.16))
  ctx.fillStyle = across
  ctx.fillRect(t.x, top, t.w, t.h)
  // pale corner strips and a string course
  ctx.fillStyle = tint('#f4f8fc', 0.22)
  ctx.fillRect(t.x, top, 3.4, t.h)
  ctx.fillRect(t.x + t.w - 3.4, top, 3.4, t.h)
  ctx.fillStyle = tint('#0b1838', 0.3)
  ctx.fillRect(t.x - 1, y - 84, t.w + 2, 1.4)
  ctx.fillStyle = tint(SNOW_LIT, 0.85)
  ctx.fillRect(t.x - 1.5, y - 85.4, t.w + 3, 1.5)
  // bell openings
  arch(ctx, cx - 4, y - 88, 8, 19)
  ctx.fillStyle = '#0a1533'
  ctx.fill()
  ctx.fillStyle = tint('#6289bf', 0.8)
  for (let k = 0; k < 4; k++) ctx.fillRect(cx - 4, y - 90.5 - k * 3.6, 8, 0.9)
  arch(ctx, cx - 3.2, y - 44, 6.4, 21)
  ctx.fillStyle = '#0a1533'
  ctx.fill()

  // clock right under the eaves: 23:10, last round
  const cy = y - 121
  ctx.fillStyle = '#ffefc9'
  ctx.beginPath()
  ctx.arc(cx, cy, 9, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#12295a'
  ctx.lineWidth = 1.3
  ctx.stroke()
  ctx.lineCap = 'butt'
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    line(
      ctx,
      [
        [cx + Math.sin(a) * 6.6, cy - Math.cos(a) * 6.6],
        [cx + Math.sin(a) * 7.9, cy - Math.cos(a) * 7.9],
      ],
      '#12295a',
      0.8,
    )
  }
  ctx.lineCap = 'round'
  const hour = ((11 + 10 / 60) / 12) * Math.PI * 2
  const minute = (10 / 60) * Math.PI * 2
  line(
    ctx,
    [
      [cx, cy],
      [cx + Math.sin(hour) * 4.4, cy - Math.cos(hour) * 4.4],
    ],
    '#0b1838',
    1.7,
  )
  line(
    ctx,
    [
      [cx, cy],
      [cx + Math.sin(minute) * 6.6, cy - Math.cos(minute) * 6.6],
    ],
    '#0b1838',
    1.1,
  )
  lights.push({ x: cx - 9, y: cy - 9, w: 18, h: 18, blinks: false, soft: true })

  onion(ctx, cx, top, t.w, 26)
}

/** The chapel next door: curved gable, small turret with its own onion. */
function chapel(ctx, x, lights) {
  const y = 6
  const w = 54
  const cx = x + w / 2
  shadow(ctx, x, y, w, 70, 0.4)
  // turret behind the gable
  ctx.fillStyle = vertical(ctx, y - 88, y - 62, [
    [0, '#5f7096'],
    [1, '#8f8f97'],
  ])
  ctx.fillRect(cx - 14, y - 86, 13, 26)
  onion(ctx, cx - 7.5, y - 86, 13.5, 13)

  const gable = () => {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x, y - 40)
    ctx.quadraticCurveTo(x + 9, y - 40, x + 11, y - 47)
    ctx.lineTo(x + 11, y - 51)
    ctx.bezierCurveTo(x + 13, y - 74, x + w - 13, y - 74, x + w - 11, y - 51)
    ctx.lineTo(x + w - 11, y - 47)
    ctx.quadraticCurveTo(x + w - 9, y - 40, x + w, y - 40)
    ctx.lineTo(x + w, y)
    ctx.closePath()
  }
  gable()
  ctx.fillStyle = vertical(ctx, y - 70, y, PLASTER_YELLOW)
  ctx.fill()
  ctx.save()
  gable()
  ctx.clip()
  const across = ctx.createLinearGradient(x, 0, x + w, 0)
  across.addColorStop(0, tint('#0b1838', 0.42))
  across.addColorStop(1, tint('#0b1838', 0.04))
  ctx.fillStyle = across
  ctx.fillRect(x, y - 80, w, 80)
  ctx.fillStyle = tint('#0b1838', 0.28)
  ctx.fillRect(x, y - 41, w, 1.2)
  ctx.restore()
  // snow on the curve
  ctx.beginPath()
  ctx.moveTo(x - 1.5, y - 41)
  ctx.quadraticCurveTo(x + 8, y - 41.5, x + 10, y - 48)
  ctx.lineTo(x + 10, y - 52)
  ctx.bezierCurveTo(x + 13, y - 76, x + w - 13, y - 76, x + w - 10, y - 52)
  ctx.lineTo(x + w - 10, y - 48)
  ctx.quadraticCurveTo(x + w - 8, y - 41.5, x + w + 1.5, y - 41)
  ctx.strokeStyle = SNOW_LIT
  ctx.lineWidth = 2
  ctx.stroke()
  // door and round window
  arch(ctx, cx - 5.5, y, 11, 21)
  ctx.fillStyle = '#0a1533'
  ctx.fill()
  ctx.fillStyle = '#ffc25c'
  ctx.beginPath()
  ctx.arc(cx, y - 52, 4.4, 0, Math.PI * 2)
  ctx.fill()
  lights.push({ x: cx - 5, y: y - 57, w: 10, h: 10, blinks: false })
}

/** The pitch of the sports ground is somewhere under here. */
function goal(ctx, x, y) {
  ctx.lineCap = 'butt'
  ctx.lineJoin = 'miter'
  const net = tint('#dbe7f5', 0.3)
  for (let i = 1; i < 9; i++)
    line(
      ctx,
      [
        [x + i * 4.2, y - 13],
        [x + i * 4.2 - 3, y + 1],
      ],
      net,
      0.4,
    )
  for (let i = 1; i < 4; i++)
    line(
      ctx,
      [
        [x, y - 13 + i * 3.6],
        [x + 38, y - 13 + i * 3.6],
      ],
      net,
      0.4,
    )
  line(
    ctx,
    [
      [x, y + 3],
      [x, y - 13],
      [x + 38, y - 13],
      [x + 38, y + 3],
    ],
    '#f4f8fc',
    1.7,
  )
  line(
    ctx,
    [
      [x - 1, y - 14.4],
      [x + 39, y - 14.4],
    ],
    '#ffffff',
    1.4,
  )
}

/* --- Trees ---------------------------------------------------------------- */

function conifer(ctx, x, y, h, random) {
  shadow(ctx, x - h * 0.2, y, h * 0.4, h, 0.1)
  const tiers = Math.round(4 + h / 16)
  ctx.fillStyle = '#0e2250'
  ctx.fillRect(x - 1.2, y - 6, 2.4, 6)
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers
    const half = h * 0.23 * (1 - t * 0.82)
    const ty = y - 4 - t * h * 0.86
    const th = (h / tiers) * 1.75
    poly(
      ctx,
      [
        [x - half, ty],
        [x - half * 0.5, ty + 1.6],
        [x, ty - 0.6],
        [x + half * 0.5, ty + 1.6],
        [x + half, ty],
        [x, ty - th],
      ],
      mix('#0e2250', '#1f4283', t * 0.7),
    )
    // snow on the branches, brighter where the moon reaches
    const s = half * (0.72 + random() * 0.2)
    ctx.beginPath()
    ctx.moveTo(x - s, ty - 1)
    ctx.quadraticCurveTo(x - s * 0.35, ty - th * 0.5, x, ty - th * 0.98)
    ctx.quadraticCurveTo(x - s * 0.2, ty - th * 0.3, x - s, ty - 1)
    ctx.fillStyle = tint(SNOW, 0.75)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(x + s, ty - 1)
    ctx.quadraticCurveTo(x + s * 0.35, ty - th * 0.5, x, ty - th * 0.98)
    ctx.quadraticCurveTo(x + s * 0.12, ty - th * 0.3, x + s, ty - 1)
    ctx.fillStyle = tint(SNOW_LIT, 0.9)
    ctx.fill()
  }
}

function branch(ctx, random, x, y, angle, length, width, depth, snow) {
  // a branch is a slightly crooked line of three pieces
  let px = x
  let py = y
  let a = angle
  const points = [[x, y]]
  for (let i = 0; i < 3; i++) {
    a += (random() - 0.5) * 0.42
    px += Math.sin(a) * (length / 3)
    py -= Math.cos(a) * (length / 3)
    points.push([px, py])
  }
  line(ctx, points, width > 1.4 ? '#0a1737' : '#122a5a', width)
  // snow lies on whatever is not too steep
  if (snow && width > 0.7 && Math.abs(Math.sin(a)) > 0.4) {
    line(
      ctx,
      points.map(([sx, sy]) => [sx, sy - width * 0.5]),
      tint(SNOW_LIT, 0.85),
      Math.max(0.5, width * 0.36),
    )
  }
  if (depth === 0) return
  const forks = depth > 3 ? 2 : 2 + (random() < 0.45 ? 1 : 0)
  for (let i = 0; i < forks; i++) {
    const side = i === 0 ? -1 : i === 1 ? 1 : random() - 0.5
    const from = points[i === 2 ? 2 : 3]
    branch(
      ctx,
      random,
      from[0],
      from[1],
      a * 0.86 + side * (0.32 + random() * 0.38),
      length * (0.68 + random() * 0.18),
      width * 0.62,
      depth - 1,
      snow,
    )
  }
  if (depth > 2 && random() < 0.8) {
    const [sx, sy] = points[1]
    branch(
      ctx,
      random,
      sx,
      sy,
      a + (random() < 0.5 ? -1.05 : 1.05),
      length * 0.55,
      width * 0.4,
      depth - 2,
      snow,
    )
  }
}

function bareTree(ctx, random, x, y, h, width, depth, lean = 0, snow = true) {
  shadow(ctx, x - width, y, width * 2, h * 0.9, 6)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  branch(ctx, random, x, y + 1, lean, h * 0.3, width, depth, snow)
}

/** «Unter der grossen Eiche»: the oak, the hut and – because there is no après-ski bar – a fire. */
function paradisli(ctx, x, lights, random) {
  const y = 15
  // a small rise
  ctx.beginPath()
  ctx.moveTo(x - 190, y + 5)
  ctx.bezierCurveTo(x - 90, y - 3, x - 60, y - 16, x + 10, y - 14)
  ctx.bezierCurveTo(x + 80, y - 13, x + 110, y - 2, x + 190, y + 4)
  ctx.closePath()
  ctx.fillStyle = vertical(ctx, y - 16, y + 5, [
    [0, '#c2d7ee'],
    [1, '#86aada'],
  ])
  ctx.fill()

  // hut
  const hx = x + 26
  const hy = y - 9
  shadow(ctx, hx, hy, 58, 34, 0.8)
  ctx.fillStyle = vertical(ctx, hy - 24, hy, [
    [0, '#0c1a3d'],
    [1, '#1b3266'],
  ])
  ctx.fillRect(hx, hy - 25, 56, 25)
  ctx.fillStyle = tint('#071029', 0.5)
  for (let i = 2; i < 56; i += 3.2) ctx.fillRect(hx + i, hy - 25, 0.7, 25)
  win(ctx, lights, hx + 9, hy - 18, 9, 8, 'on')
  // the old skis on the wall
  ctx.lineCap = 'round'
  line(
    ctx,
    [
      [hx + 26, hy - 8],
      [hx + 49, hy - 18],
    ],
    '#b98a52',
    1.3,
  )
  line(
    ctx,
    [
      [hx + 26, hy - 18],
      [hx + 49, hy - 8],
    ],
    '#b98a52',
    1.3,
  )
  poly(
    ctx,
    [
      [hx - 6, hy - 23],
      [hx - 2, hy - 34],
      [hx + 63, hy - 30],
      [hx + 63, hy - 24],
    ],
    vertical(ctx, hy - 34, hy - 23, [
      [0, SNOW_LIT],
      [1, SNOW],
    ]),
  )

  bareTree(ctx, random, x, y - 11, 262, 13, 7, -0.05)

  // the fire bowl with three people around it
  const fx = x - 62
  const fy = y - 6
  ctx.save()
  ctx.translate(fx, fy + 1)
  ctx.scale(1, 0.24)
  ctx.fillStyle = radial(ctx, 0, 0, 74, [
    [0, tint('#ffb35c', 0.85)],
    [0.4, tint('#ff9b45', 0.35)],
    [1, tint('#ff9b45', 0)],
  ])
  ctx.fillRect(-74, -74, 148, 148)
  ctx.restore()
  person(ctx, fx - 21, fy + 1, '#0b1838', '#e1231a', 1)
  person(ctx, fx - 13, fy - 2, '#13244e', '#dde9f4', 1)
  person(ctx, fx + 17, fy, '#0b1838', '#ffcf1a', -1)
  ctx.fillStyle = '#071029'
  ctx.beginPath()
  ctx.ellipse(fx, fy - 4.5, 7, 2.6, 0, 0, Math.PI)
  ctx.fill()
  line(
    ctx,
    [
      [fx - 5, fy + 1],
      [fx - 3.5, fy - 4],
    ],
    '#071029',
    1,
  )
  line(
    ctx,
    [
      [fx + 5, fy + 1],
      [fx + 3.5, fy - 4],
    ],
    '#071029',
    1,
  )
  return { x: fx, y: fy - 5 }
}

function person(ctx, x, y, coat, hat, face) {
  ctx.fillStyle = '#071029'
  ctx.fillRect(x - 2.4, y - 8, 2, 8)
  ctx.fillRect(x + 0.4, y - 8, 2, 8)
  ctx.fillStyle = coat
  ctx.beginPath()
  ctx.roundRect(x - 3.2, y - 16, 6.4, 9.6, 2)
  ctx.fill()
  // firelight on the side that faces the fire
  ctx.fillStyle = tint('#ff9b45', 0.8)
  ctx.fillRect(face > 0 ? x + 2.2 : x - 3.2, y - 15, 1, 8)
  ctx.fillStyle = '#e0a072'
  ctx.beginPath()
  ctx.arc(x, y - 18, 2.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = hat
  ctx.beginPath()
  ctx.arc(x, y - 18.6, 2.5, Math.PI, 0)
  ctx.fill()
}

function lamp(ctx, x, y, h, lights) {
  ctx.lineCap = 'round'
  line(
    ctx,
    [
      [x, y],
      [x, y - h],
      [x + 5, y - h - 2.5],
    ],
    '#0b1838',
    1.1,
  )
  ctx.save()
  ctx.translate(x + 6, y + 1)
  ctx.scale(1, 0.26)
  ctx.fillStyle = radial(ctx, 0, 0, 46, [
    [0, tint('#ffd58a', 0.75)],
    [1, tint('#ffd58a', 0)],
  ])
  ctx.fillRect(-46, -46, 92, 92)
  ctx.restore()
  ctx.fillStyle = '#fff0c8'
  ctx.beginPath()
  ctx.ellipse(x + 6, y - h - 1.6, 2.6, 1.3, 0, 0, Math.PI * 2)
  ctx.fill()
  lights.push({ x: x + 2, y: y - h - 5, w: 8, h: 7, blinks: false })
}

/* --- Village -------------------------------------------------------------- */

const ON = 'on'
const OFF = 'off'
const BLINK = 'blinks'

function paintVillage(ctx, view, random) {
  // far row, half in the fog
  for (let x = view.left - 20; x < view.right; x += 26 + random() * 62) {
    if (x > -120 && x < 140) continue
    const w = 22 + random() * 20
    farHouse(
      ctx,
      x,
      -3 + random() * 3,
      w,
      20 + random() * 13,
      random() < 0.62 ? 0.2 + random() * 0.5 : 0,
    )
  }
  // hedges and orchards between them
  for (let i = 0; i < 46; i++) {
    const x = view.left + random() * (view.right - view.left)
    const size = 5 + random() * 8
    ctx.fillStyle = tint('#2a5296', 0.5)
    ctx.beginPath()
    for (let k = 0; k < 6; k++) {
      const r = size * (0.35 + random() * 0.4)
      const px = x + (random() - 0.5) * size * 2.4
      ctx.moveTo(px + r, -r)
      ctx.arc(px, -r * (0.6 + random()), r, 0, Math.PI * 2)
    }
    ctx.fill()
  }
}

const HOUSES = [
  { kind: 'gable', x: -222, y: 4, gable: 40, long: 52, wall: 30, roof: 32, dir: 1, windows: { gable: [[12, 9, ON], [28, 9, OFF], [20, -9, BLINK]], long: [OFF, ON] } },
  { kind: 'farm', x: 156, y: 7, w: 116, wall: 34, roof: 44, fire: true, windows: [[ON, BLINK, OFF], [ON, ON, OFF]] },
  { kind: 'gable', x: -368, y: 9, gable: 46, long: 60, wall: 34, roof: 36, dir: 1, fire: true, windows: { gable: [[14, 10, ON], [32, 10, ON], [23, -8, OFF]], long: [BLINK, OFF, ON] } },
  { kind: 'gable', x: 392, y: 9, gable: 44, long: 62, wall: 34, roof: 36, dir: -1, windows: { gable: [[13, 10, BLINK], [31, 10, ON], [22, -9, ON]], long: [ON, OFF, BLINK] } },
  { kind: 'farm', x: 412, y: 13, w: 138, wall: 40, roof: 52, flip: true, fire: true, windows: [[OFF, ON, BLINK], [ON, OFF, ON]] },
  { kind: 'gable', x: 590, y: 10, gable: 42, long: 54, wall: 32, roof: 33, dir: 1, windows: { gable: [[12, 9, ON], [30, 9, BLINK], [21, -9, OFF]], long: [ON, OFF] } },
  { kind: 'farm', x: 716, y: 16, w: 128, wall: 38, roof: 48, windows: [[ON, OFF, ON], [BLINK, ON, OFF]] },
  { kind: 'gable', x: 884, y: 12, gable: 42, long: 54, wall: 32, roof: 33, dir: 1, windows: { gable: [[12, 9, ON], [30, 9, ON], [21, -9, OFF]], long: [ON, OFF] } },
  { kind: 'farm', x: -900, y: 14, w: 128, wall: 38, roof: 48, windows: [[ON, OFF, ON], [BLINK, ON, OFF]] },
  { kind: 'gable', x: -1040, y: 10, gable: 42, long: 54, wall: 32, roof: 33, dir: 1, windows: { gable: [[12, 9, ON], [30, 9, ON], [21, -9, OFF]], long: [ON, OFF] } },
] // prettier-ignore

/* --- Foreground ----------------------------------------------------------- */

const bankY = (view, x) =>
  view.field + 10 * Math.sin(x * 0.0043 + 0.7) + 5 * Math.sin(x * 0.0117 + 2.1) - 6

function paintBank(ctx, view, random) {
  const { left, right, bottom, field } = view
  ctx.beginPath()
  ctx.moveTo(left, bottom + 4)
  for (let x = left; x <= right + 6; x += 6) ctx.lineTo(x, bankY(view, x))
  ctx.lineTo(right + 6, bottom + 4)
  ctx.closePath()
  // bright as far as the closing words, dark from where the small print begins
  const reach = view.dusk - field
  const px = 1 / view.scale
  const gradient = ctx.createLinearGradient(0, field, 0, bottom)
  const stop = (y, colour) =>
    gradient.addColorStop(clamp((y - field) / (bottom - field), 0, 1), colour)
  stop(field, '#cfe0f3')
  stop(field + 18 * px, '#adc9e8')
  stop(view.dusk - 56 * px, '#8db1df')
  stop(view.dusk - 20 * px, '#4675b8')
  stop(view.dusk + 14 * px, '#1f4486')
  stop(view.dusk + 170 * px, '#0f2352')
  stop(bottom, NIGHT)
  ctx.fillStyle = gradient
  ctx.fill()
  ctx.save()
  ctx.clip()
  // drifts
  for (let i = 0; i < 90; i++) {
    const t = random()
    const x = left + random() * (right - left)
    const y = field + 8 + t * reach * 0.8
    const w = 60 + random() * 240
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + w * 0.45, y - 5 - random() * 9, x + w, y + 2)
    ctx.quadraticCurveTo(x + w * 0.5, y + 3 + random() * 5, x, y)
    ctx.fillStyle = random() < 0.5 ? tint('#ffffff', 0.07) : tint('#123a78', 0.08)
    ctx.fill()
  }
  // glitter
  for (let i = 0; i < (right - left) * 0.16; i++) {
    const t = random() ** 1.6
    ctx.fillStyle = tint('#ffffff', 0.25 + random() * 0.6)
    ctx.fillRect(left + random() * (right - left), field + t * reach, 0.9, 0.9)
  }
  ctx.restore()
  // moonlit edge
  ctx.beginPath()
  for (let x = left; x <= right + 6; x += 6) {
    if (x === left) ctx.moveTo(x, bankY(view, x))
    else ctx.lineTo(x, bankY(view, x))
  }
  ctx.strokeStyle = tint('#ffffff', 0.85)
  ctx.lineWidth = 1.6
  ctx.stroke()
}

/**
 * Paints everything that stands still, in steps (a generator, so the caller can let the page
 * breathe in between). Returns the places that come alive later: `windows` (some of them go on
 * and off) and the `fire`.
 */
export function* paintNight(ctx, view) {
  moonX = view.moon
  const random = seeded(4703) // the postcode of Kestenholz
  const lights = []
  paintSky(ctx, view, random)
  yield
  paintRidge(ctx, view, random)
  yield
  paintVillage(ctx, view, random)
  paintField(ctx, view, random)
  yield

  const things = HOUSES.filter((h) => h.x > view.left - 260 && h.x < view.right + 60).map((h) => ({
    y: h.y,
    paint: () => (h.kind === 'farm' ? farmhouse : gableHouse)(ctx, h, lights, random),
  }))
  things.push({ y: 7, paint: () => church(ctx, lights, random) })
  things.push({ y: 6, paint: () => chapel(ctx, 92, lights) })
  things.push({ y: 30, paint: () => goal(ctx, -206, fieldY(view, -190, 0.105)) })
  for (const [x, y, h] of [
    [-254, 6, 62],
    [-238, 9, 42],
    [148, 9, 36],
    [282, 8, 66],
    [566, 12, 66],
    [-410, 13, 52],
    [700, 14, 58],
    [862, 15, 70],
    [-760, 14, 72],
    [-738, 18, 50],
  ]) {
    things.push({ y, paint: () => conifer(ctx, x, y, h, random) })
  }
  for (const [x, y, h] of [
    [-122, 12, 70],
    [402, 17, 92],
    [668, 20, 110],
  ]) {
    things.push({ y, paint: () => bareTree(ctx, random, x, y, h, h * 0.04, 5) })
  }
  for (const [x, y] of [
    [-142, 14],
    [88, 15],
    [300, 18],
  ]) {
    things.push({ y, paint: () => lamp(ctx, x, y, 27, lights) })
  }
  things.sort((a, b) => a.y - b.y).forEach((thing) => thing.paint())

  yield

  // The oak keeps its place at the left edge of the picture, whatever its width
  const oakX = Math.max(-560, view.left + 118)
  const fire = paradisli(ctx, oakX, lights, random)

  // every lit window warms the air around it a little
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (const light of lights) {
    if (light.blinks) continue
    const cx = light.x + light.w / 2
    const cy = light.y + light.h / 2
    const r = light.soft ? 26 : 15
    ctx.fillStyle = radial(ctx, cx, cy, r, [
      [0, tint('#ff9b45', light.soft ? 0.3 : 0.42)],
      [1, tint('#ff9b45', 0)],
    ])
    ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r)
  }
  ctx.restore()

  return { windows: lights.filter((l) => l.blinks), fire }
}

export { paintBank }

/* --- Corduroy ------------------------------------------------------------- */

/** Lanes of the field from the village towards us, as fractions of its depth. */
export const LANES = [
  [0.17, 0.31],
  [0.31, 0.49],
  [0.49, 0.71],
  [0.71, 0.94],
]

export function lanePath(view, lane) {
  const [v0, v1] = LANES[lane]
  const path = new Path2D()
  path.moveTo(view.left - 10, fieldY(view, view.left - 10, v0))
  for (let x = view.left - 10; x <= view.right + 10; x += 10) path.lineTo(x, fieldY(view, x, v0))
  for (let x = view.right + 10; x >= view.left - 10; x -= 10) path.lineTo(x, fieldY(view, x, v1))
  path.closePath()
  return path
}

/** Freshly groomed snow, the whole field at once; the groomer uncovers it bit by bit. */
export function paintCorduroy(ctx, view) {
  LANES.forEach(([v0, v1], lane) => {
    ctx.save()
    ctx.clip(lanePath(view, lane))
    ctx.fillStyle = tint('#c6daf0', 0.2)
    ctx.fillRect(view.left, -10, view.right - view.left, view.field + 40)
    const grooves = 11
    const pitch = ((v1 - v0) * view.field) / grooves
    for (let i = 0; i <= grooves; i++) {
      const v = v0 + ((v1 - v0) * i) / grooves
      for (const [offset, colour, width] of [
        [0, tint('#0f2a5c', 0.42), pitch * 0.42],
        [-pitch * 0.42, tint('#f4f8fc', 0.55), pitch * 0.3],
      ]) {
        ctx.beginPath()
        for (let x = view.left - 10; x <= view.right + 10; x += 10) {
          const y = fieldY(view, x, v) + offset
          if (x === view.left - 10) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.strokeStyle = colour
        ctx.lineWidth = width
        ctx.stroke()
      }
    }
    ctx.restore()
  })
}
