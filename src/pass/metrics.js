// Text widths for the headline face (Archivo, 900, 125 % wide), so the name can be fitted without
// waiting for the font – and identically in the preview and in the exported picture.

/** Advance widths in 1/100 em for U+0021…U+007E, measured from the font. */
const ASCII = (
  '39 60 77 75 117 106 32 39 39 43 75 38 42 38 31 81 73 81 81 82 81 81 75 83 81 37 38 75 75 75 74 ' +
  '124 95 93 94 93 86 81 101 101 39 76 99 79 118 101 101 86 101 94 88 88 99 94 123 96 97 88 39 31 ' +
  '39 75 68 36 81 79 81 79 81 53 80 79 34 34 77 34 120 79 81 79 79 51 75 54 79 75 117 83 75 68 39 ' +
  '29 39 75'
)
  .split(' ')
  .map(Number)

const EXTRA = {
  ' ': 29,
  ß: 80,
  Æ: 125,
  æ: 127,
  Ø: 101,
  ø: 81,
  Œ: 149,
  œ: 132,
  Ł: 79,
  ł: 34,
  '«': 64,
  '»': 64,
  '–': 62,
  '—': 125,
  '’': 32,
  '‘': 32,
  '“': 61,
  '”': 61,
  '…': 114,
}

let ctx = null

/** Width in em of characters the table doesn't know: other scripts, emoji. */
function measureForeign(text) {
  // Generous guess for the server (where names are never foreign: the field starts empty)
  if (typeof document === 'undefined') return [...text].length * 1.25
  ctx ??= document.createElement('canvas').getContext('2d')
  ctx.font = `900 expanded 100px 'Archivo Variable', sans-serif`
  return (ctx.measureText(text).width / 100) * 1.06
}

function known(char) {
  if (char in EXTRA) return EXTRA[char]
  // é, ü, Č … are as wide as their base letter
  const code = char.normalize('NFD').codePointAt(0)
  return ASCII[code - 33]
}

/** Other scripts and emoji are taller than Latin capitals and need more air above and below. */
export const isForeign = (text) => [...text].some((char) => known(char) === undefined)

/** Width of `text` in em, set in the headline face with the given tracking. */
export function widthOf(text, tracking = 0) {
  const chars = [...text]
  let sum = 0
  for (const char of chars) {
    const width = known(char)
    if (width === undefined) return measureForeign(text) + tracking * chars.length
    sum += width
  }
  return sum / 100 + tracking * Math.max(0, chars.length - 1)
}

/**
 * Largest size at which `text` fits into `width`, on one line or – where that is bigger – broken
 * at a space into two.
 */
export function fitName(text, { width, max, maxTwo, tracking }) {
  const sizeFor = (lines, limit) =>
    Math.min(limit, ...lines.map((line) => width / widthOf(line, tracking)))

  let best = { lines: [text], size: sizeFor([text], max) }
  const words = text.split(' ')
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
    const size = sizeFor(lines, maxTwo)
    // Two lines need to be clearly bigger, otherwise one calm line wins
    if (size > best.size * (best.lines.length === 1 ? 1.12 : 1)) best = { lines, size }
  }
  return best
}
