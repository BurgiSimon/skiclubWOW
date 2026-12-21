// The light of the day, by progress down the mountain: golden → alpenglow → blue hour → night.
// Colours change in small steps (LIGHT_STEPS over the whole run) so that the sprites only have to
// be re-tinted every second or so and no colour strings are built per frame.

export const LIGHT_STEPS = 72

const KEYS = [
  {
    at: 0,
    snow: '#f4f3fb',
    piste: '#ffffff',
    relief: '#ffe3cd',
    groove: '#dfe3f3',
    shadow: '#a9baf3',
    track: '#b4c1f0',
    contour: '#c9b3c4',
    tint: '#fff7ec',
    sun: [1.25, 0.46],
    lamps: 0,
  },
  {
    at: 0.24,
    snow: '#fdebe4',
    piste: '#fffaf5',
    relief: '#ffcfae',
    groove: '#e6d9e8',
    shadow: '#9fa9ee',
    track: '#acb1eb',
    contour: '#d99c8c',
    tint: '#ffe9d2',
    sun: [1.75, 0.6],
    lamps: 0,
  },
  {
    at: 0.46,
    snow: '#f9cdc9',
    piste: '#ffe6dd',
    relief: '#ffb596',
    groove: '#e4bfd2',
    shadow: '#978ddd',
    track: '#ad98de',
    contour: '#cb7f93',
    tint: '#f9cfc6',
    sun: [2.35, 0.76],
    lamps: 0.1,
  },
  {
    at: 0.62,
    snow: '#bdaee4',
    piste: '#d8c9f3',
    relief: '#d9b4d8',
    groove: '#bba9e0',
    shadow: '#8b7fcb',
    track: '#9b8ed4',
    contour: '#8c7dc7',
    tint: '#bdacdf',
    sun: [2.9, 0.9],
    lamps: 0.55,
  },
  {
    at: 0.74,
    snow: '#7a8fd8',
    piste: '#95a9ea',
    relief: '#8d9fe2',
    groove: '#8093db',
    shadow: '#6f83cb',
    track: '#6f83cd',
    contour: '#5d72be',
    tint: '#8799dd',
    sun: [-0.7, 0.3],
    lamps: 0.9,
  },
  {
    at: 0.88,
    snow: '#465f9f',
    piste: '#5b76ba',
    relief: '#526bad',
    groove: '#4d67aa',
    shadow: '#3a508a',
    track: '#425a9b',
    contour: '#36508d',
    tint: '#6d83c0',
    sun: [-0.85, 0.34],
    lamps: 1,
  },
  {
    at: 1,
    snow: '#3a5192',
    piste: '#4d68ad',
    relief: '#465f9f',
    groove: '#42599c',
    shadow: '#2d417a',
    track: '#374e8d',
    contour: '#2b427c',
    tint: '#627ab7',
    sun: [-0.9, 0.36],
    lamps: 1,
  },
]

const COLOURS = ['snow', 'piste', 'relief', 'groove', 'shadow', 'track', 'contour', 'tint']

export const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
export const css = (rgb, alpha = 1) =>
  `rgb(${rgb.map((v) => Math.round(v)).join(' ')}${alpha < 1 ? ` / ${alpha}` : ''})`
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)

const PARSED = KEYS.map((key) => {
  const parsed = { ...key }
  for (const name of COLOURS) parsed[name] = toRgb(key[name])
  return parsed
})

/** The light at progress 0…1, as [r, g, b] arrays plus shadow direction and lamp brightness. */
export function lightAt(progress) {
  const p = Math.min(1, Math.max(0, progress))
  let i = 0
  while (i < PARSED.length - 2 && PARSED[i + 1].at <= p) i++
  const a = PARSED[i]
  const b = PARSED[i + 1]
  const t = (p - a.at) / (b.at - a.at)
  const light = { lamps: a.lamps + (b.lamps - a.lamps) * t }
  for (const name of COLOURS) light[name] = mix(a[name], b[name], t)
  // Sun and moon do not swing through each other: switch while there is hardly any shadow
  light.sun = a.sun[0] * b.sun[0] < 0 ? (t < 0.55 ? a.sun : b.sun) : mix(a.sun, b.sun, t)
  return light
}

/** Colour of a thing in the given light (multiplied, like the atlas). */
export function lit(hex, light, keep = 0) {
  const base = toRgb(hex)
  return css(base.map((v, i) => (v * (light.tint[i] + (255 - light.tint[i]) * keep)) / 255))
}
