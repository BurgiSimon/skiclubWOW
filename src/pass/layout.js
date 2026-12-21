// The pass as a list of drawing operations. SkiPass.vue turns the list into SVG (live preview,
// prerendered), render.js draws the very same list on a canvas (PNG export) – so what you see is
// what you save.
//
// Operations: path | text | image | group ({ move, deg, scale, clip, items }).
import { BOOT_PATH, WORDMARK_PATH } from '@/components/brand/brand-paths.js'
import { club } from '@/data/club.js'
import { barcode } from '@/utils/barcode.js'
import { avatar } from './avatar.js'
import { fitName, isForeign, widthOf } from './metrics.js'
import { byId, cleanName, DISCIPLINES, KINDS, LEVELS, NAME_FALLBACK, PLACE } from './options.js'

/** Credit-card format */
export const W = 1000
export const H = 630
export const RADIUS = 38
/** The hole for the lanyard */
export const SLOT = { x: 425, y: 36, w: 150, h: 30 }
/** Photo / portrait field; its lower edge is covered by the snow */
export const PHOTO = { x: 612, y: 16, w: 278, h: 404 }
/** Hologram sticker */
export const FOIL = { x: 846, y: 74, r: 54 }

const INK = '#0b1020'
const SNOW = '#ffffff'
const MUTED = '#46566f'
const BASE = 404 // where every run ends, just above the name

/** Fonts by role. `stretch` as CSS percentage and as canvas keyword. */
export const FONTS = {
  wide: { family: "'Archivo Variable', sans-serif", weight: 900, stretch: ['125%', 'expanded'] },
  text: { family: "'Archivo Variable', sans-serif", weight: 700, stretch: ['100%', 'normal'] },
  hand: { family: "'Gochi Hand', cursive", weight: 400, stretch: ['100%', 'normal'] },
  led: { family: "'Doto Variable', monospace", weight: 900, stretch: ['100%', 'normal'] },
}

export const PASS_COLORS = {
  blue: { sky: '#0a5fc8', panel: '#a9c6e3', on: SNOW, lens: '#ffcf1a', stamp: '#e1231a' },
  red: { sky: '#e1231a', panel: '#ffb08a', on: SNOW, lens: '#1b62c4', stamp: '#123a78' },
  black: { sky: '#12151c', panel: '#c9d8e8', on: SNOW, lens: '#e1231a', stamp: '#e1231a' },
  yellow: { sky: '#ffcf1a', panel: '#dde9f4', on: INK, lens: '#e1231a', stamp: '#e1231a' },
}

/**
 * The piste colour decides how steep the run on the pass is – and with it how big the number is
 * and where it stands, so that it never slides into the club's name.
 */
export const SLOPES = {
  blue: { drop: 84, bumps: 0, length: 860, start: 128, size: 300 },
  red: { drop: 184, bumps: 0, length: 700, start: 206, size: 262 },
  black: { drop: 266, bumps: 0, length: 570, start: 272, size: 232 },
  yellow: { drop: 142, bumps: 15, length: 720, start: 186, size: 262 },
}

export const mixSlope = (a, b, t) =>
  Object.fromEntries(Object.keys(a).map((key) => [key, a[key] + (b[key] - a[key]) * t]))

export function slopeY({ drop, bumps, length }, x) {
  const t = Math.min(1, Math.max(0, (x - 30) / length))
  const fade = Math.sin(Math.PI * t)
  return BASE - (drop * (1 + Math.cos(Math.PI * t))) / 2 - bumps * fade * Math.sin(x / 21)
}

const round = (n) => Math.round(n * 10) / 10

function slopeLine(slope, from, to, offset = 0, wave = 0) {
  const points = []
  for (let x = from; x <= to; x += 5) {
    const y = slopeY(slope, x) + offset + wave * Math.sin(x / 19)
    points.push(`${round(x)} ${round(y)}`)
  }
  return `M${points.join('L')}`
}

/** Places glyphs side by side on the slope, each one turned to its own patch of snow. */
function onSlope(slope, glyphs, start, size, tracking) {
  let x = start
  return glyphs.map(({ width, ...glyph }) => {
    const advance = (width + tracking) * size
    // Sit on the chord under the glyph, not on the tangent: no floating corners
    const angleAt = (from, to) => Math.atan2(slopeY(slope, to) - slopeY(slope, from), to - from)
    let angle = angleAt(x, x + advance)
    angle = angleAt(x, x + advance * Math.cos(angle))
    const end = x + advance * Math.cos(angle)
    const middle = (x + end) / 2
    // …and a little into the snow
    const y = (slopeY(slope, x) + slopeY(slope, end)) / 2 + 5
    x = end
    return { ...glyph, x: round(middle), y: round(y), deg: round((angle * 180) / Math.PI) }
  })
}

// Two loops, drawn as one thick line: ∞ is not in the font
const INFINITY =
  'M0 -88C-46 -150 -84 -172 -122 -172A84 84 0 0 0 -122 -4C-84 -4 -46 -26 0 -88C46 -150 84 -172 122 -172A84 84 0 0 1 122 -4C84 -4 46 -26 0 -88z'

function mark(slope, kind, color) {
  if (kind.mark === '∞') {
    const [spot] = onSlope(slope, [{ width: 1 }], slope.start - 10, slope.size * 1.36, 0)
    return [
      {
        type: 'group',
        move: [spot.x, spot.y],
        deg: spot.deg,
        scale: slope.size / 312,
        items: [{ type: 'path', d: INFINITY, stroke: color, width: 56 }],
      },
    ]
  }
  const word = kind.mark.length > 2
  const size = slope.size * (word ? 0.56 : 1)
  const tracking = -0.05
  const glyphs = [...kind.mark].map((value) => ({ value, width: widthOf(value) }))
  return onSlope(slope, glyphs, slope.start - (word ? 40 : 0), size, tracking).map((glyph, i) => ({
    type: 'group',
    key: `mark-${kind.id}-${i}`,
    move: [glyph.x, glyph.y],
    deg: glyph.deg,
    items: [
      {
        type: 'text',
        value: glyph.value,
        x: 0,
        y: 0,
        size,
        font: 'wide',
        fill: color,
        anchor: 'middle',
      },
    ],
  }))
}

/** Where the photo sits inside its field. `zoom` 1 = just covers it. */
export function photoRect({ width, height, zoom, cx, cy }) {
  const scale = Math.max(PHOTO.w / width, PHOTO.h / height) * zoom
  const w = width * scale
  const h = height * scale
  const place = (start, field, size, center) =>
    size <= field
      ? start + (field - size) / 2
      : Math.min(start, Math.max(start + field - size, start + field / 2 - center * size))
  return { x: place(PHOTO.x, PHOTO.w, w, cx), y: place(PHOTO.y, PHOTO.h, h, cy), w, h }
}

/** Zoom at which the whole picture is visible with some air around it – for logos (≤ 1) */
export function wholeZoom({ width, height }) {
  const [x, y] = [PHOTO.w / width, PHOTO.h / height]
  return Math.floor((Math.min(x, y) / Math.max(x, y)) * 86) / 100
}

export const roundedRect = ({ x, y, w, h }, r) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}` +
  `h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`

/** Outline of the card with the hole punched out (fill rule: evenodd) */
export const CARD_PATH =
  roundedRect({ x: 0, y: 0, w: W, h: H }, RADIUS) + roundedRect(SLOT, SLOT.h / 2)

/** Four digits that belong to a name, for the line next to the barcode */
function serial(seed) {
  let sum = 7
  for (const char of seed) sum = (sum * 31 + char.codePointAt(0)) % 9973
  return String(sum).padStart(4, '0')
}

function field(x, label, value) {
  return [
    { type: 'text', value: label, x, y: 571, size: 19, font: 'text', weight: 600, fill: MUTED },
    { type: 'text', value, x, y: 600, size: 27, font: 'text', weight: 800, fill: INK },
  ]
}

/**
 * @param state { name, kind, level, discipline, photo?, stamped? }
 * @param slope shape of the run – pass an in-between shape while it is morphing
 */
export function passOps(state, slope = SLOPES[state.level]) {
  const kind = byId(KINDS, state.kind)
  const level = byId(LEVELS, state.level)
  const discipline = byId(DISCIPLINES, state.discipline)
  const base = PASS_COLORS[level.id]
  const colors = { ...base, beanie: base.sky }
  const name = cleanName(state.name) || NAME_FALLBACK
  const seed = `${name}|${kind.id}|${level.id}|${discipline.id}`

  const sky = { x: 16, y: 16, w: 874, h: 420 }
  const snow = `${slopeLine(slope, 7, 1006)}V630H7z`
  const fit = fitName(name, {
    width: 826,
    max: isForeign(name) ? 100 : 126,
    maxTwo: 64,
    tracking: -0.035,
  })
  const lineHeight = fit.size * 0.98
  // Optically centred between the snow line and the row of fields
  const nameBottom = fit.lines.length > 1 ? 534 : 474 + fit.size * 0.36

  const code = barcode(seed, 74)
  const barScale = 532 / code.width

  const portrait = state.photo
    ? [
        { type: 'path', d: roundedRect(PHOTO, 0), fill: SNOW },
        { type: 'image', photo: state.photo, ...photoRect(state.photo) },
      ]
    : [
        { type: 'path', d: roundedRect(PHOTO, 0), fill: colors.panel },
        {
          type: 'group',
          move: [PHOTO.x + PHOTO.w / 2, 404],
          scale: 0.96,
          items: avatar({ colors, discipline: discipline.id, sponsor: kind.id === 'sponsor' }),
        },
      ]

  return [
    { type: 'path', d: roundedRect({ x: 0, y: 0, w: W, h: H }, 0), fill: SNOW },
    {
      type: 'group',
      key: 'picture',
      clip: roundedRect(sky, 24),
      items: [
        { type: 'path', key: 'sky', d: roundedRect(sky, 0), fill: colors.sky },
        { type: 'group', key: 'portrait', clip: roundedRect(PHOTO, 0), items: portrait },
        { type: 'group', key: 'mark', items: mark(slope, kind, colors.on) },
      ],
    },
    { type: 'path', key: 'snow', d: snow, fill: SNOW },
    {
      type: 'group',
      key: 'tracks',
      clip: roundedRect({ x: 16, y: 16, w: 874, h: 598 }, 24),
      items: [0, 13].map((offset) => ({
        type: 'path',
        d: slopeLine(slope, 7, 560, 30 + offset, 7),
        stroke: '#c9d8e8',
        width: 5,
      })),
    },
    // club, top left
    {
      type: 'group',
      key: 'boot',
      move: [44, 42],
      scale: 0.4,
      items: [{ type: 'path', d: BOOT_PATH, fill: colors.on }],
    },
    {
      type: 'group',
      key: 'wordmark',
      move: [116, 40],
      scale: 0.082,
      items: [{ type: 'path', d: WORDMARK_PATH, fill: colors.on, rule: 'evenodd' }],
    },
    {
      type: 'text',
      key: 'season',
      value: `Saison ${club.season}`,
      x: 125,
      y: 107,
      size: 25,
      font: 'text',
      weight: 700,
      fill: colors.on,
    },
    // name
    ...fit.lines.map((value, i) => ({
      type: 'text',
      key: `name-${i}`,
      value,
      x: 42,
      y: round(nameBottom - (fit.lines.length - 1 - i) * lineHeight),
      size: round(fit.size),
      font: 'wide',
      tracking: -0.035,
      fill: INK,
    })),
    ...field(44, 'Abo', kind.id === 'mitglied' ? `${kind.label} Nr. ${PLACE}` : kind.label),
    ...field(250, 'Pischte', `${level.label} – ${level.level}`),
    ...field(506, 'Disziplin', discipline.label),
    ...field(642, 'Gültig ab', 'nächstem Anlass'),
    // stub with barcode, printed by the machine
    { type: 'path', d: 'M894 40V590', stroke: '#c9d8e8', width: 4, dash: [4, 12] },
    {
      type: 'path',
      key: 'barcode',
      d: code.bars
        .map((bar) => `M936 ${round(49 + bar.x * barScale)}h40v${round(bar.width * barScale)}h-40z`)
        .join(''),
      fill: INK,
    },
    {
      type: 'group',
      move: [924, 581],
      deg: -90,
      items: [
        {
          type: 'text',
          value: `SCK-${PLACE} GSUECH ${serial(seed)} CHESTEHOUZ`,
          x: 0,
          y: 0,
          size: 25,
          font: 'led',
          fill: INK,
        },
      ],
    },
    ...(state.stamped ? [stamp(colors.stamp)] : []),
  ]
}

/** What happens to every application, everywhere. */
export function stamp(color) {
  return {
    type: 'group',
    key: 'stamp',
    move: [178, 376],
    deg: -6,
    scale: 0.78,
    items: [
      {
        type: 'path',
        d: roundedRect({ x: -176, y: -43, w: 352, h: 86 }, 8),
        fill: SNOW,
        stroke: color,
        width: 7,
      },
      {
        type: 'path',
        d: roundedRect({ x: -166, y: -33, w: 332, h: 66 }, 4),
        stroke: color,
        width: 2.5,
      },
      {
        type: 'text',
        value: 'PENDENT',
        x: 0,
        y: 17,
        size: 47,
        font: 'wide',
        fill: color,
        anchor: 'middle',
      },
    ],
  }
}
