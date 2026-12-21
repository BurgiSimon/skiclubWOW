// Geometry and passengers of the chairlift (ChairLift.vue). All lengths are «world units»: the
// scene is WORLD.height units high and one unit is `--u` CSS pixels, so the same drawing works on
// every screen – phones simply see a shorter stretch of the line.

export const WORLD = { width: 2800, height: 720 }

export const SEATS = 2 // per chair
export const CHAIR_GAP = 232 // distance between two chairs
export const PYLON_GAP = 640
export const PYLONS = [540, 1180, 1820, 2460]

/** Everything climbs to the right at the same rate, the chronicle below the lift relies on it. */
export const CLIMB = 0.082
export const GROUND = 668 // height of the snow at the left edge

const CABLE = 292
const SAG = 34

export const groundY = (x) => GROUND - CLIMB * x

/** Height of the cable: straight between two pylon heads, minus a parabola for the sag. */
export function cableY(x, { top = CABLE, sag = SAG } = {}) {
  const t = (((x - PYLONS[0]) / PYLON_GAP) % 1) + 1
  const part = t % 1
  return top - CLIMB * x + 4 * sag * part * (1 - part)
}

/** The return line runs behind the pylons: further away, so smaller, higher up and flatter. */
const RETURN = { top: CABLE - 52, sag: 22, shift: 46 }
export const returnY = (x) => cableY(x - RETURN.shift, RETURN)

export function cablePath(yAt, from = -PYLON_GAP, to = WORLD.width) {
  let d = ''
  for (let x = from; x <= to; x += 40) d += `${d ? 'L' : 'M'}${x} ${yAt(x).toFixed(1)}`
  return d
}

/** Swing in degrees: a slow sway plus the little kick every chair gets when it rolls over a pylon. */
export function swing(x, seconds, index) {
  const sincePylon = (((x - PYLONS[0]) % PYLON_GAP) + PYLON_GAP) % PYLON_GAP
  const kick = 3.4 * Math.exp(-sincePylon / 130) * Math.sin(sincePylon / 19)
  return 1.3 * Math.sin(seconds * 1.15 + index * 1.7) + kick
}

/* --- Passengers ------------------------------------------------------------ */

const MUSTARD = '#e3a72f'
const GREEN = '#3b8a5a'
const PETROL = '#1d6f83'
const RED = '#e1231a'
const GREY = '#a3b0c0'
const BLACK = '#262e40'
const WHITE = '#ffffff'
const GOLD = '#ffcf1a'

// Founders are recognised by the golden helmet. Two of them wear the club fleece (grey shoulders,
// black sleeves) – like on the photo. Even ones sit on the near side: no waving there, the arm would
// hide the neighbour's face.
const FOUNDERS = [
  { jacket: MUSTARD, yoke: BLACK, pants: BLACK, ski: RED, lens: '#ff8a3c', arm: 'bar' },
  { jacket: BLACK, yoke: GREY, pants: PETROL, ski: WHITE, lens: '#6fb6f2', arm: 'wave' },
  { jacket: GREEN, yoke: GREEN, pants: BLACK, ski: GOLD, lens: '#ff8a3c', arm: 'can' },
  { jacket: RED, yoke: RED, pants: GREY, ski: BLACK, lens: '#6fb6f2', arm: 'bar', scarf: WHITE },
  { jacket: PETROL, yoke: PETROL, pants: MUSTARD, ski: RED, lens: '#ff8a3c', arm: 'bar' },
  { jacket: BLACK, yoke: GREY, pants: BLACK, ski: GREEN, lens: '#ff8a3c', arm: 'poles' },
  { jacket: GREY, yoke: BLACK, pants: RED, ski: PETROL, lens: '#6fb6f2', arm: 'bar' },
  { jacket: MUSTARD, yoke: MUSTARD, pants: GREEN, ski: WHITE, lens: '#6fb6f2', arm: 'wave' },
].map((look) => ({ ...look, founder: true, hat: 'helmet', hatColor: GOLD }))

const MEMBERS = [
  { jacket: RED, yoke: BLACK, pants: BLACK, hat: 'beanie', hatColor: PETROL, arm: 'bar' },
  { jacket: PETROL, yoke: GREY, pants: BLACK, hat: 'helmet', hatColor: WHITE, arm: 'wave' },
  { jacket: GREY, yoke: GREY, pants: GREEN, hat: 'bobble', hatColor: RED, arm: 'bar' },
  { jacket: BLACK, yoke: BLACK, pants: MUSTARD, hat: 'helmet', hatColor: RED, arm: 'poles' },
  { jacket: GREEN, yoke: BLACK, pants: GREY, hat: 'helmet', hatColor: BLACK, arm: 'bar' },
  { jacket: MUSTARD, yoke: MUSTARD, pants: PETROL, hat: 'beanie', hatColor: BLACK, arm: 'can' },
  { jacket: PETROL, yoke: PETROL, pants: RED, hat: 'bobble', hatColor: WHITE, arm: 'bar' },
  { jacket: RED, yoke: RED, pants: BLACK, hat: 'helmet', hatColor: PETROL, arm: 'bar' },
  { jacket: BLACK, yoke: MUSTARD, pants: BLACK, hat: 'helmet', hatColor: GREEN, arm: 'bar' },
  { jacket: GREY, yoke: PETROL, pants: BLACK, hat: 'bobble', hatColor: GREEN, arm: 'wave' },
].map((look, i) => ({
  ...look,
  founder: false,
  ski: [WHITE, RED, GOLD, GREY, RED][i % 5],
  lens: ['#ff8a3c', '#6fb6f2', '#d9e2ec'][i % 3],
  scarf: i % 4 === 2 ? GOLD : undefined,
}))

const SKIN = ['#f3c9a5', '#eab892', '#f6d3b4', '#dfa57d']

/**
 * The club on its chairs, first chair first: founders, then everyone who joined later, and one empty
 * chair at the end. Works for any number of members (an odd one rides alone).
 */
export function fillChairs(founders, members) {
  const riders = Array.from({ length: members }, (_, i) => {
    const look = i < founders ? FOUNDERS[i % 8] : MEMBERS[(i - founders) % MEMBERS.length]
    return { ...look, skin: SKIN[(i * 7) % SKIN.length] }
  })
  const chairs = []
  for (let i = 0; i < riders.length; i += SEATS) {
    chairs.push({ id: `chair-${i / SEATS}`, riders: riders.slice(i, i + SEATS) })
  }
  return [...chairs, { id: 'free', riders: [] }]
}

/* --- Scenery ---------------------------------------------------------------- */

/** A fir, foot at (0, 0). */
export function firPath(h) {
  const w = h * 0.23
  const p = (x, y) => `${(x * w).toFixed(1)} ${(-y * h).toFixed(1)}`
  return (
    `M${p(0, 1)}L${p(0.42, 0.68)}L${p(0.24, 0.7)}L${p(0.72, 0.4)}L${p(0.44, 0.43)}L${p(1, 0.1)}` +
    `L${p(0.14, 0.13)}L${p(0.14, -0.04)}L${p(-0.14, -0.04)}L${p(-0.14, 0.13)}L${p(-1, 0.1)}` +
    `L${p(-0.44, 0.43)}L${p(-0.72, 0.4)}L${p(-0.24, 0.7)}L${p(-0.42, 0.68)}Z`
  )
}

// Repeatable «random» numbers (the server and the browser must draw the same hills)
const noise = (i) => {
  const x = Math.sin(i * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}

const FLOOR = WORLD.height - 20 // hills end below the snow line, but not at the edge of the drawing

/** Skyline of a wooded ridge: long waves plus a jagged tree line. */
function ridge(base, waves, jag, step = 12) {
  let d = `M0 ${FLOOR}`
  for (let x = 0, i = 0; x <= WORLD.width + step; x += step, i++) {
    const y = waves.reduce((sum, [size, length, shift]) => {
      return sum - size * Math.sin((x + shift) / length)
    }, base)
    d += `L${x} ${Math.round(y - jag * noise(i + base))}`
  }
  return `${d}V${FLOOR}Z`
}

/** The first two chains of the Jura as seen from the village. */
export const RIDGES = [
  ridge(
    408,
    [
      [34, 260, 40],
      [13, 97, 10],
      [5, 41, 0],
    ],
    2,
  ),
  ridge(
    486,
    [
      [22, 190, 420],
      [9, 71, 0],
    ],
    7,
  ),
]

/** The hill in front of the village. */
export const FOREGROUND = ridge(
  574,
  [
    [13, 170, 300],
    [4, 47, 0],
  ],
  5,
)

/** Firs on the slope: [x, height], foot on the snow. */
export const FIRS = [
  [18, 92], [52, 64], [424, 58], [446, 84], [478, 50], [884, 70], [914, 104], [946, 60],
  [1012, 48], [1262, 62], [1290, 96], [1326, 124], [1364, 78], [1398, 54], [1540, 88], [1572, 116],
  [1602, 66], [1760, 54], [1880, 92], [1912, 132], [1950, 80], [2110, 70], [2140, 98], [2300, 120],
  [2336, 74], [2420, 60], [2560, 104], [2592, 70], [2700, 88],
].map(([x, h]) => ({ x, y: groundY(x) + 5, d: firPath(h) })) // prettier-ignore
