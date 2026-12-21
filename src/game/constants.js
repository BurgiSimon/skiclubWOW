// World units: roughly one centimetre on a ruler held against the screen at scale 1.
// y points down the slope, x to the right (seen from above), z up. A standing skier is ~46 high.

export const TOP_M = 2255
export const BOTTOM_M = 450

/** Fixed simulation step: 120 Hz, independent of the display. */
export const STEP = 1 / 120

export const SKIER_R = 9
export const GRAVITY = 640

/**
 * The four slopes. Colours mean the same as everywhere on the site: difficulty.
 * `vmax` is the speed standing upright and pointing straight down, `pull` how fast it gets there.
 * `clear` is half the width that stays free of obstacles around the ideal line.
 * `rows` is the distance between obstacle rows.
 */
export const STAGES = [
  { id: 'blue', vmax: 440, pull: 270, width: 285, clear: 96, rows: 230, sway: 0.42 },
  { id: 'red', vmax: 530, pull: 330, width: 265, clear: 84, rows: 165, sway: 0.5 },
  { id: 'black', vmax: 610, pull: 400, width: 235, clear: 74, rows: 118, sway: 0.56 },
  { id: 'yellow', vmax: 545, pull: 330, width: 245, clear: 80, rows: 170, sway: 0.5 },
]

export const RAMPS = {
  small: { lift: 0.4, half: 46, length: 58 },
  medium: { lift: 0.56, half: 50, length: 70 },
  big: { lift: 0.74, half: 56, length: 86 },
}

export const POINTS = {
  can: 10,
  beer: 60,
  beanie: 80,
  gate: 30,
  slalom: 200,
  gnome: 40,
  gnomesAll: 400,
  near: 20,
  airPerSecond: 150,
  spin: 150,
  lift: 300,
  clean: 400,
  crash: -60,
  secondUnderPar: 30,
}

/** Finish faster than this and every second counts. */
export const PAR_TIME = 95

export const COMBO_WINDOW = 3.4
export const MAX_MULTIPLIER = 5
