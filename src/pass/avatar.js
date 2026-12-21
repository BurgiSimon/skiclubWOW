// The person on the pass as long as there is no photo: club beanie, goggles, club jacket –
// plus whatever their Spezialdisziplin requires. Same line-and-fill style as the boot logo.
// Origin = middle of the chest, drawn in the units of the pass (1000 × 630).
import { BOOT_PATH } from '@/components/brand/brand-paths.js'

const INK = '#0b1020'
const SNOW = '#ffffff'
const LINE = 8

const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`

const rounded = (x, y, w, h, r) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}` +
  `h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`

const shape = (d, fill, width = LINE) => ({ type: 'path', d, fill, stroke: INK, width })
const flat = (d, fill) => ({ type: 'path', d, fill })
const line = (d, stroke = INK, width = LINE) => ({ type: 'path', d, stroke, width })
const group = (items, x = 0, y = 0, deg = 0, scale = 1) => ({
  type: 'group',
  move: [x, y],
  deg,
  scale,
  items,
})

const MOUTHS = {
  ski: 'M-22 -124q20 20 46 -2',
  fest: 'M-26 -128q26 34 54 -2z',
  jass: 'M-18 -118h38', // nobody smiles at the Jass table
  zaeme: 'M-24 -126q24 24 50 0',
}

function head({ beanie, cuff, lens, mouth }) {
  const open = mouth.endsWith('z')
  return [
    // face
    shape('M-62 -214v56c0 42 28 66 62 66s62 -24 62 -66v-56z', SNOW),
    open ? shape(mouth, INK, 6) : line(mouth, INK, 7),
    // goggles: strap, frame, lens with the mountain they are looking at
    flat('M-72 -198h144v34h-144z', INK),
    shape(
      'M-46 -212h92c12 0 18 8 17 20l-3 22c-2 14 -12 20 -24 20c-16 0 -20 -14 -36 -14s-20 14 -36 14' +
        'c-12 0 -22 -6 -24 -20l-3 -22c-1 -12 5 -20 17 -20z',
      lens,
    ),
    flat(
      'M-50 -168l24 -26l13 12l11 -9l22 20q-12 -7 -20 -7q-12 0 -20 6q-10 10 -20 9q-8 0 -10 -5z',
      SNOW,
    ),
    line('M26 -198l14 0', SNOW, 7),
    // beanie
    shape('M-70 -226c-4 -74 26 -100 70 -100s74 26 70 100z', beanie),
    line('M-26 -230c-2 -40 2 -68 12 -88M26 -230c2 -40 -2 -68 -12 -88', INK, 5),
    shape(rounded(-78, -246, 156, 40, 14), cuff),
    shape(circle(0, -340, 24), cuff),
  ]
}

/** Crossed behind the back, like on every village coat of arms that is short of a lion */
const skis = (color) => {
  const ski = (deg) =>
    group(
      [shape('M-17 120V-352q0 -30 17 -40q17 10 17 40V120z', color), line('M-15 -326h30', INK, 6)],
      0,
      0,
      deg,
    )
  return group([ski(-17), ski(17)], 0, 14)
}

const mug = (color) =>
  group(
    [
      line('M38 -52h22q12 0 12 12v26q0 12 -12 12h-22', INK, 13),
      shape(rounded(-40, -74, 80, 96, 8), color),
      line('M-14 -44v44M12 -44v44', INK, 5),
      shape(
        'M-50 -66c-8 -26 14 -38 28 -30c8 -20 36 -18 42 0c18 -8 36 4 30 26c-4 14 -20 10 -22 2c-4 14 -26 14 -30 0c-6 14 -26 12 -28 -2c-4 12 -18 12 -20 4z',
        SNOW,
      ),
    ],
    88,
    -40,
    8,
  )

const HEART = 'M0 14c-22 -14 -18 -32 -8 -32c5 0 8 5 8 8c0 -3 3 -8 8 -8c10 0 14 18 -8 32z'
const DIAMOND = 'M0 -20l13 18l-13 18l-13 -18z'
const SPADE =
  'M0 -20c4 10 18 14 18 25c0 9 -11 11 -15 4l4 11h-14l4 -11c-4 7 -15 5 -15 -4c0 -11 14 -15 18 -25z'

const cards = () => {
  const card = (deg, d, fill) =>
    group(
      [shape(rounded(-32, -128, 64, 96, 8), SNOW, 7), group([flat(d, fill)], 0, -80, 0, 1.25)],
      0,
      0,
      deg,
    )
  return group(
    [card(-26, SPADE, INK), card(2, HEART, '#e1231a'), card(30, DIAMOND, '#e1231a')],
    74,
    44,
    4,
  )
}

/** Jacket with the light yoke, zip and club boot – the boot makes room for a sponsor. */
function jacket({ body, yoke, sponsor }) {
  return [
    shape('M-138 80V-6c0 -40 34 -58 88 -74h100c54 16 88 34 88 74V80z', body),
    flat('M-128 -8c4 -32 34 -46 80 -60h96c46 14 76 28 80 60c-60 22 -196 22 -256 0z', yoke),
    shape('M-52 -66l6 -54c24 16 68 16 92 0l6 54c-28 18 -76 18 -104 0z', body),
    line('M0 -54V80', sponsor ? yoke : INK, 4),
    ...(sponsor
      ? [
          { ...line(rounded(-62, -48, 124, 38, 3), INK, 4), dash: [10, 7] },
          {
            type: 'text',
            value: 'dis Logo',
            x: 0,
            y: -19,
            size: 34,
            font: 'hand',
            fill: INK,
            anchor: 'middle',
          },
        ]
      : [group([flat(BOOT_PATH, INK)], 36, -52, 0, 0.23)]),
  ]
}

export function avatar({ colors, discipline, sponsor }) {
  const buddy = {
    beanie: colors.lens,
    cuff: SNOW,
    lens: colors.sky,
    mouth: MOUTHS.zaeme,
  }
  const me = {
    beanie: colors.beanie,
    cuff: SNOW,
    lens: colors.lens,
    mouth: MOUTHS[discipline] ?? MOUTHS.ski,
  }
  const parts = { body: INK, yoke: '#9fb0c6', sponsor }

  if (discipline === 'zaeme') {
    return [
      group([...jacket({ ...parts, sponsor: false }), ...head(buddy)], 74, -26, 5, 0.9),
      group([...jacket(parts), ...head(me)], -46, 4, -4),
    ]
  }
  return [
    ...(discipline === 'ski' ? [skis(colors.lens)] : []),
    group([...jacket(parts), ...head(me)], { fest: -34, jass: -18 }[discipline] ?? 0, 0),
    ...(discipline === 'fest' ? [mug('#ffcf1a')] : []),
    ...(discipline === 'jass' ? [cards()] : []),
  ]
}
