// Composes photos of any aspect ratio into rows without cropping and without holes, in reading
// order. Pure and deterministic (also runs at prerender time), so new photos in data/photos.js
// find their place on their own.
//
// A row is a list of columns, a column is a number of photos stacked on top of each other:
// [1, 1, 2] = photo | photo | two photos stacked. All rows share the same width, so a row's height
// follows from its photos. Which rows are used is decided by dynamic programming over all splits.

/**
 * How the rows may look per layout. Units: percent of the total width.
 * `height` is the ideal row height, `min`/`max` the comfortable range, `tile` the narrowest photo.
 */
export const WIDE = {
  gap: 0.8,
  height: 44,
  min: 30,
  max: 54,
  tile: 20,
  panorama: true,
  rows: [[1], [1, 1], [1, 1, 1], [1, 1, 1, 1], [1, 2], [2, 1], [1, 2, 1], [1, 1, 2], [2, 1, 1]],
}

export const MEDIUM = {
  gap: 1.2,
  height: 58,
  min: 40,
  max: 78,
  tile: 30,
  panorama: true,
  rows: [[1], [1, 1], [1, 2], [2, 1], [1, 1, 1]],
}

/** Phones: full width, or two portraits side by side. */
export const NARROW = {
  gap: 1.2,
  height: 72,
  min: 60,
  max: 140,
  tile: 45,
  panorama: false,
  rows: [[1], [1, 1]],
}

// Costs, relative to a row that is off the ideal height by a factor of e (= 1)
const OUT_OF_RANGE = 20
const TILE_TOO_SMALL = 12
const SAME_ROW_AGAIN = 0.12
const PANORAMA_BONUS = 0.4

/** Splits `photos` into the columns of `shape` and solves for the common height. */
function composeRow(photos, shape, { gap, panorama }) {
  // a photo that carries a whole row may be shown as a panorama (see `wide` in photos.js)
  const ratio = ({ picture, wide }) =>
    (panorama && photos.length === 1 && wide) || picture.img.w / picture.img.h

  let next = 0
  const columns = shape.map((size) => photos.slice(next, (next += size)))
  // Every column's width is linear in the row height h: slope · h + offset
  const lines = columns.map((column) => {
    const slope = 1 / column.reduce((sum, p) => sum + 1 / ratio(p), 0)
    return { slope, offset: -(column.length - 1) * gap * slope }
  })
  const width = 100 - (shape.length - 1) * gap
  const height =
    (width - lines.reduce((sum, l) => sum + l.offset, 0)) /
    lines.reduce((sum, l) => sum + l.slope, 0)

  const tiles = []
  let x = 0
  columns.forEach((column, i) => {
    const w = lines[i].slope * height + lines[i].offset
    let y = 0
    for (const p of column) {
      const h = w / ratio(p)
      tiles.push({ x, y, w, h, columns: shape.length })
      y += h + gap
    }
    x += w + gap
  })
  return { height, tiles }
}

function costOf(photos, row, layout) {
  const off = Math.log(row.height / layout.height)
  const out = Math.log(row.height / Math.min(layout.max, Math.max(layout.min, row.height)))
  let cost = off ** 2 + OUT_OF_RANGE * out ** 2
  if (layout.panorama && photos.length === 1 && photos[0].wide) cost -= PANORAMA_BONUS
  for (const tile of row.tiles) {
    if (tile.w < layout.tile) cost += TILE_TOO_SMALL * Math.log(layout.tile / tile.w) ** 2
  }
  return cost
}

/**
 * Returns `{ height, tiles }`: one `{ x, y, w, h, columns }` per photo in percent of the total
 * width, `columns` being the number of columns in the photo's row.
 */
export function composeMosaic(photos, layout) {
  // best[i] = cheapest way to place the first i photos, per row shape used last
  const best = Array.from({ length: photos.length + 1 }, () => new Map())
  best[0].set(-1, { cost: 0, rows: [] })

  for (let start = 0; start < photos.length; start++) {
    layout.rows.forEach((shape, id) => {
      const end = start + shape.reduce((a, b) => a + b, 0)
      if (end > photos.length) return
      const slice = photos.slice(start, end)
      const row = composeRow(slice, shape, layout)
      const rowCost = costOf(slice, row, layout)
      for (const [previous, state] of best[start]) {
        const cost = state.cost + rowCost + (previous === id ? SAME_ROW_AGAIN : 0)
        if (cost < (best[end].get(id)?.cost ?? Infinity)) {
          best[end].set(id, { cost, rows: [...state.rows, row] })
        }
      }
    })
  }

  const [winner] = [...best[photos.length].values()].sort((a, b) => a.cost - b.cost)
  const tiles = []
  let y = 0
  for (const row of winner.rows) {
    for (const tile of row.tiles) tiles.push({ ...tile, y: tile.y + y })
    y += row.height + layout.gap
  }
  return { height: Math.max(0, y - layout.gap), tiles }
}
