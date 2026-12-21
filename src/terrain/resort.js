// What stands on the mountain: runs, the (half) lift, the village, trees and the 18 skiers.
// Map coordinates: x left → right, z back → front, both −1…1. The summit is at about (0.19, −0.31).
import { splitByDate } from '../utils/date.js'

/** Runs from high to low, see layoutRuns for who gets which. */
const MAIN_RUN = [
  [0.22, -0.29],
  [0.31, -0.23],
  [0.43, -0.13],
  [0.53, 0.0],
  [0.6, 0.14],
  [0.57, 0.3],
  [0.46, 0.42],
  [0.38, 0.56],
  [0.33, 0.66],
]
const RUNS = [
  [
    [0.18, -0.28],
    [0.13, -0.19],
    [0.06, -0.08],
    [0.03, 0.05],
    [0.07, 0.18],
    [0.14, 0.3],
    [0.17, 0.42],
  ],
  [
    [0.235, -0.25],
    [0.29, -0.13],
    [0.33, 0.0],
    [0.31, 0.12],
    [0.34, 0.24],
    [0.28, 0.36],
    [0.24, 0.47],
  ],
  [
    [-0.21, -0.02],
    [-0.17, 0.1],
    [-0.24, 0.22],
    [-0.19, 0.34],
    [-0.11, 0.44],
    [-0.04, 0.54],
  ],
  [
    [-0.42, 0.06],
    [-0.4, 0.18],
    [-0.46, 0.29],
    [-0.38, 0.4],
    [-0.29, 0.48],
    [-0.24, 0.6],
  ],
]
const SIDE_RUNS = [
  [
    [-0.79, -0.3],
    [-0.82, -0.14],
    [-0.72, -0.02],
    [-0.66, 0.1],
    [-0.7, 0.22],
  ],
  [
    [0.83, -0.42],
    [0.86, -0.26],
    [0.8, -0.1],
    [0.85, 0.06],
    [0.81, 0.2],
  ],
]

/**
 * Gives every event a run: the featured one the long main run, dated events the others from top to
 * bottom, events without a date the side valleys. Upcoming events choose first, past ones get what
 * is left; without `now` nothing counts as past. Returns `[{ event, path, dashed, past }]`.
 */
export function layoutRuns(events, pending, now = new Date(0)) {
  const { upcoming, past } = splitByDate(events, now)
  const free = [...RUNS, MAIN_RUN, ...SIDE_RUNS]
  const paths = new Map()
  const give = (event, path) => {
    if (!event || !path || paths.has(event)) return
    paths.set(event, path)
    free.splice(free.indexOf(path), 1)
  }
  give(
    upcoming.find((event) => event.featured),
    MAIN_RUN,
  )
  pending.forEach((event, i) => give(event, SIDE_RUNS[i]))
  const all = [...upcoming, ...pending, ...past]
  for (const event of all) give(event, free[0])
  return all
    .filter((event) => paths.has(event))
    .map((event) => ({
      event,
      path: paths.get(event),
      dashed: !event.date,
      past: past.includes(event),
    }))
}

/** The «Halber Skilift»: starts in the village, gives up halfway. */
export const LIFT = { from: [0.13, 0.6], to: [0.2, 0.17], pylons: 6 }

export const VILLAGE = { x: 0.22, z: 0.76, church: [0.24, 0.72] }

/** Jacket colours of the club (from the photos: mustard, green, petrol, red, grey …). */
export const JACKETS = [
  [0.89, 0.14, 0.11],
  [0.95, 0.66, 0.1],
  [0.1, 0.45, 0.36],
  [0.06, 0.37, 0.78],
  [0.12, 0.13, 0.17],
  [0.96, 0.42, 0.1],
]
