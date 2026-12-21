// Builds the whole descent from a seed: piste, ideal line, obstacles, set pieces, forest, village.
// Everything is placed around an «ideal line» that is guaranteed to stay free, so every seed can be
// skied cleanly – and the autopilot in bot.js can prove it (see game.test.js).

import { BOTTOM_M, STAGES, TOP_M } from './constants.js'
import { createRng } from './rng.js'

const SAMPLE = 20 // distance between samples of centre, width and line
const LANE = 78 // distance of the groomer from the edge
const LEAD_IN = 1200 // snow above the start and below the finish, so the camera never sees an edge
const LEAD_OUT = 2400

// [type, length, options] – lengths are fixed, so every seed has the same altitude profile
const PLAN = {
  blue: [
    ['open', 640],
    ['cans', 560],
    ['slalom', 1540, { gates: 4, spacing: 360, swing: 78, half: 62 }],
    ['free', 420],
    ['ramp', 860, { size: 'small' }],
    ['cans', 560],
    ['free', 700, { beer: true }],
  ],
  red: [
    ['free', 420],
    ['gnomes', 1640],
    ['cans', 540],
    ['ramp', 1000, { size: 'medium' }],
    ['free', 440, { beer: true }],
    ['slalom', 2120, { gates: 6, spacing: 345, swing: 92, half: 54 }],
    ['beanie', 460],
    ['groomer', 960],
    ['free', 320],
  ],
  black: [
    ['free', 560],
    ['cans', 540],
    ['alley', 960],
    ['groomer', 960],
    ['slalom', 1760, { gates: 5, spacing: 345, swing: 98, half: 48 }],
    ['ramp', 1360, { size: 'big' }],
    ['free', 600, { beer: true }],
    ['cans', 540],
    ['alley', 1080],
    ['free', 260],
  ],
  yellow: [
    ['free', 300],
    ['beanie', 420],
    ['car', 900],
    ['cans', 520],
    ['free', 600, { beer: true, fire: true }],
    ['slalom', 1440, { gates: 4, spacing: 345, swing: 92, half: 50 }],
    ['car', 900],
    ['free', 300],
    ['ramp', 1240, { size: 'big', shovelled: true }],
    ['runin', 480],
  ],
}

const smooth = (t) => t * t * (3 - 2 * t)
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))

function valueNoise(seed) {
  const hash = (i, j) => {
    let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ seed
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
  }
  return (x, y) => {
    const i = Math.floor(x)
    const j = Math.floor(y)
    const u = smooth(x - i)
    const v = smooth(y - j)
    const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u
    const bottom = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u
    return top * (1 - v) + bottom * v
  }
}

export function createCourse(seed = 1) {
  const rng = createRng(seed)
  const noise = valueNoise(seed)

  // 1. Stages and segments with their absolute position on the slope
  const stages = []
  const segments = []
  let cursor = 0
  for (const stage of STAGES) {
    const start = cursor
    for (const [type, length, options] of PLAN[stage.id]) {
      segments.push({ type, y: cursor, length, stage, ...options })
      cursor += length
    }
    stages.push({ ...stage, start, end: cursor })
  }
  const finishY = cursor

  const stageAt = (y) => stages.find((s) => y < s.end) ?? stages[stages.length - 1]
  const altitudeAt = (y) => TOP_M - (TOP_M - BOTTOM_M) * clamp(y / finishY, 0, 1)

  // 2. Waypoints of the ideal line, as offset from the centre of the piste
  const waypoints = [
    { y: -LEAD_IN, x: 0 },
    { y: 260, x: 0 },
  ]
  let side = rng.sign()
  const add = (y, x) => {
    const last = waypoints[waypoints.length - 1]
    if (y - last.y < 90) return
    // never steeper than a skier can carve at full speed
    const reach = stageAt(y).sway * (y - last.y)
    waypoints.push({ y, x: clamp(x, last.x - reach, last.x + reach) })
  }
  const hold = (from, to, x) => {
    add(from, x)
    waypoints.push({ y: to, x: waypoints[waypoints.length - 1].x })
  }
  for (const seg of segments) {
    const { y, length, stage } = seg
    const room = stage.width - stage.clear - 24
    if (seg.type === 'slalom') {
      seg.poles = []
      for (let i = 0; i < seg.gates; i++) {
        side = -side
        const gateY = y + 260 + i * seg.spacing
        add(gateY, side * seg.swing)
        seg.poles.push(gateY)
      }
    } else if (seg.type === 'ramp') {
      side = -side
      hold(y + 210, y + length - 120, side * rng.range(0.05, 0.35) * room)
    } else if (seg.type === 'groomer') {
      seg.side = side
      side = -side
      hold(y + 230, y + length - 60, side * Math.max(72, 0.55 * room))
    } else if (seg.type === 'car' || seg.type === 'runin' || seg.type === 'open') {
      hold(y + 200, y + length - 40, seg.type === 'runin' ? 0 : side * 0.2 * room)
    } else {
      const gap = 330
      for (let at = y + gap * 0.6; at < y + length - 60; at += gap * rng.range(0.85, 1.25)) {
        if (rng.chance(0.78)) side = -side
        add(at, side * rng.range(0.25, 0.95) * room)
      }
    }
  }
  waypoints.push({ y: finishY + 60, x: 0 }, { y: finishY + LEAD_OUT, x: 0 })

  // 3. Sampled curves
  const samples = Math.ceil((finishY + LEAD_IN + LEAD_OUT) / SAMPLE) + 2
  const centreX = new Float32Array(samples)
  const halfWidth = new Float32Array(samples)
  const lineX = new Float32Array(samples)
  const phase = [rng.range(0, 6.28), rng.range(0, 6.28), rng.range(0, 6.28)]
  let w = 0
  for (let i = 0; i < samples; i++) {
    const y = i * SAMPLE - LEAD_IN
    // the piste swings most in the middle of the run; start and finish are centred
    const calm = smooth(clamp(y / 1500, 0, 1)) * smooth(clamp((finishY - y) / 1700, 0, 1))
    centreX[i] =
      calm *
      (190 * Math.sin(y / 1750 + phase[0]) +
        90 * Math.sin(y / 830 + phase[1]) +
        40 * Math.sin(y / 420 + phase[2]))
    const stage = stageAt(y)
    const blend = smooth(clamp((y - stage.start) / 500, 0, 1))
    const previous = stages[Math.max(0, stages.indexOf(stage) - 1)]
    const flare = 120 * smooth(clamp((y - finishY + 700) / 900, 0, 1))
    halfWidth[i] =
      previous.width +
      (stage.width - previous.width) * blend +
      14 * Math.sin(y / 260 + phase[1]) +
      flare
    while (w < waypoints.length - 2 && waypoints[w + 1].y < y) w++
    const a = waypoints[w]
    const b = waypoints[w + 1]
    lineX[i] = centreX[i] + a.x + (b.x - a.x) * smooth(clamp((y - a.y) / (b.y - a.y), 0, 1))
  }
  const sample = (array) => (y) => {
    const t = clamp((y + LEAD_IN) / SAMPLE, 0, samples - 1.001)
    const i = Math.floor(t)
    return array[i] + (array[i + 1] - array[i]) * (t - i)
  }
  const centre = sample(centreX)
  const width = sample(halfWidth)
  const line = sample(lineX)

  // 4. Set pieces and obstacles
  const objects = [] // everything that stands up; sorted by y at the end
  const movers = [] // groomers and the half ski lift
  const decals = [] // flat things: road, relief, moguls
  const put = (kind, x, y, extra) => {
    const object = { kind, x, y, r: 0, solid: false, scale: 1, flip: false, ...extra }
    objects.push(object)
    return object
  }
  const placed = []
  const isFree = (x, y, r, clear) => {
    for (const dy of [-46, 0, 46]) if (Math.abs(x - line(y + dy)) < clear + r) return false
    for (let i = placed.length - 1; i >= 0 && placed[i].y > y - 420; i--) {
      const o = placed[i]
      if (Math.hypot(o.x - x, (o.y - y) * 0.8) < o.r + r + 46) return false
    }
    return true
  }
  const obstacle = (kind, x, y, extra) => placed.push(put(kind, x, y, { solid: true, ...extra }))

  const KINDS = {
    blue: ['rock', 'fir', 'fir', 'rock', 'cannon'],
    red: ['fir', 'fir', 'rock', 'fir', 'cannon', 'rock'],
    black: ['fir', 'fir', 'fir', 'rock', 'rock'],
    yellow: ['bare', 'fir', 'bare', 'rock', 'fir'],
  }
  const radius = { fir: 11, bare: 10, rock: 15, cannon: 15 }

  function scatter(seg, from, to, density = 1) {
    const { stage } = seg
    for (let y = from; y < to; y += stage.rows * density * rng.range(0.75, 1.25)) {
      const tries = stage.id === 'black' ? 3 : 2
      for (let i = 0; i < tries; i++) {
        const kind = rng.pick(KINDS[stage.id])
        const scale = kind === 'cannon' ? 1 : rng.range(0.85, 1.25)
        const r = radius[kind] * scale
        const near = rng.chance(0.55)
        const x = near
          ? line(y) + rng.sign() * (stage.clear + r + rng.range(4, 46))
          : centre(y) + rng.range(-1, 1) * (width(y) - 16)
        if (Math.abs(x - centre(y)) > width(y) - 6 || !isFree(x, y, r, stage.clear)) continue
        obstacle(kind, x, y, { r, scale, flip: rng.chance(0.5) })
        if (!rng.chance(0.4)) break
      }
    }
  }
  const cans = (from, count, spacing = 62) => {
    for (let i = 0; i < count; i++) {
      const y = from + i * spacing
      put('can', line(y), y, { r: 20 })
    }
  }

  let ramps = 0
  for (const seg of segments) {
    const { type, y, length, stage } = seg
    const end = y + length
    switch (type) {
      case 'open':
        scatter(seg, y + 520, end)
        break
      case 'cans':
        cans(y + 40, 7)
        scatter(seg, y + 60, end)
        break
      case 'free':
        scatter(seg, y + 40, end, 0.92)
        if (stage.id === 'black') moguls(y, end)
        if (seg.beer) {
          const at = y + length * 0.62
          put('beer', line(at) + rng.sign() * stage.clear * 0.92, at, { r: 24 })
        }
        if (seg.fire) {
          const at = y + length * 0.5
          const s = line(at) > centre(at) ? -1 : 1
          put('camp', centre(at) + s * (width(at) + 60), at, { solid: true, r: 34, flip: s > 0 })
        }
        break
      case 'alley':
        // the narrow part: trees and rocks close on both sides of the line
        for (let at = y + 110; at < end - 60; at += stage.rows * rng.range(1, 1.2)) {
          for (const s of [-1, 1]) {
            const kind = rng.chance(0.72) ? 'fir' : 'rock'
            const scale = rng.range(0.9, 1.25)
            const r = radius[kind] * scale
            const x = line(at) + s * (stage.clear + r + rng.range(2, 30))
            const ay = at + rng.range(-30, 30)
            if (isFree(x, ay, r, stage.clear - 4)) {
              obstacle(kind, x, ay, { r, scale, flip: rng.chance(0.5) })
            }
          }
        }
        cans(y + length * 0.42, 6)
        break
      case 'slalom': {
        const gates = seg.poles.map((gateY, i) => {
          const gate = {
            y: gateY,
            x: line(gateY),
            half: seg.half,
            colour: i % 2 ? 'blue' : 'red',
            index: i,
            count: seg.gates,
            crossX: null,
          }
          for (const s of [-1, 1]) {
            put('gate', gate.x + s * seg.half, gateY, { r: 5, soft: true, side: s, gate })
          }
          return gate
        })
        gates.forEach((gate) => (gate.series = gates))
        for (let i = 0; i < gates.length - 1; i++) {
          const mid = (gates[i].y + gates[i + 1].y) / 2
          if (stage.id !== 'black' || i % 2) put('can', line(mid), mid, { r: 20 })
        }
        scatter(seg, y + 160, end - 60, 1.5)
        break
      }
      case 'ramp': {
        const at = y + 330
        const x = line(at)
        put('ramp', x, at, { size: seg.size, shovelled: !!seg.shovelled, index: ramps++ })
        cans(at - 210, 3, 60)
        if (seg.shovelled) {
          put('shoveller', x - 104, at - 26, { solid: true, r: 9 })
          put('helper', x + 96, at - 40, { solid: true, r: 9 })
          put('stuckskis', x - 142, at - 66, { solid: true, r: 5 })
        }
        placed.push({ x, y: at, r: 80 }, { x, y: at + 60, r: 60 })
        scatter(seg, at + 220, end, 1.1)
        if (stage.id !== 'blue') {
          const landing = at + (seg.size === 'big' ? 1040 : 640)
          if (landing < end) put('beer', x, landing, { r: 26 })
        }
        break
      }
      case 'gnomes': {
        // exactly seven, like in the photo from the ski day
        const gap = (length - 380) / 7
        for (let i = 0; i < 7; i++) {
          const at = y + 260 + i * gap
          const s = i % 2 ? 1 : -1
          put('gnome', line(at) + s * 60, at, { r: 11, soft: true, index: i, flip: s > 0 })
        }
        put('ad', line(y + 90) - 150, y + 90, { solid: true, r: 8 })
        scatter(seg, y + 200, end, 1.35)
        break
      }
      case 'beanie':
        put('beanie', line(y + length * 0.55), y + length * 0.55, { r: 26 })
        scatter(seg, y + 40, end)
        break
      case 'groomer': {
        const at = y + 420
        const x = centre(at) + seg.side * (width(at) - LANE)
        const travel = 460
        movers.push({
          kind: 'groomer',
          lane: seg.side,
          x,
          y: at,
          x0: x,
          y0: at,
          vx: 0,
          vy: 72,
          wakeAt: at - 1050,
          travel,
          hw: 40,
          hh: 30,
          startT: -1,
        })
        cans(y + 300, 6, 70)
        break
      }
      case 'car': {
        // The half ski lift: drives across so that whoever is on the line meets the open boot
        const at = y + 560
        const direction = rng.sign()
        const x = line(at) - direction * 520
        decals.push({ kind: 'road', x: centre(at), y: at, h: 92 })
        movers.push({
          kind: 'car',
          x,
          y: at,
          x0: x,
          y0: at,
          vx: direction * 262,
          vy: 0,
          wakeAt: at - 1120,
          travel: 2400,
          hw: 58,
          hh: 20,
          startT: -1,
          passed: false,
        })
        put('roadsign', centre(at) - (width(at) + 34), at - 74, { solid: true, r: 5 })
        placed.push({ x: line(at), y: at, r: 60 })
        break
      }
    }
  }

  function moguls(from, to) {
    let row = 0
    for (let y = from + 40; y < to; y += 58, row++) {
      const half = width(y) - 40
      for (let x = -half + (row % 2) * 34; x < half; x += 68) {
        decals.push({
          kind: 'mogul',
          x: centre(y) + x + rng.range(-9, 9),
          y: y + rng.range(-9, 9),
          scale: rng.range(0.8, 1.15),
        })
      }
    }
  }

  // 5. Edges: piste poles, altitude boards, stage signs
  for (let y = 60; y < finishY - 160; y += 230) {
    const stage = stageAt(y)
    for (const s of [-1, 1]) {
      put('pole', centre(y) + s * (width(y) + 6), y, {
        r: 4,
        soft: true,
        colour: stage.id,
        side: s,
      })
    }
  }
  stages.forEach((stage, index) => {
    const y = index === 0 ? 120 : stage.start + 20
    for (const s of [-1, 1]) {
      put('stagesign', centre(y) + s * (width(y) + 36), y, { solid: true, r: 6, colour: stage.id })
    }
  })

  // 6. Start and finish
  put('starthut', 0, -86, {})
  put('summit', -170, -150, { solid: true, r: 12 })
  put('crowd', -284, finishY + 14, { variant: 0 })
  put('crowd', 284, finishY + 14, { variant: 1 })
  put('finish', 0, finishY, { half: width(finishY) - 20 })
  put('trough', 215, finishY + 330, { solid: true, r: 30 })
  put('camp', -225, finishY + 350, { solid: true, r: 34 })
  put('church', 128, finishY + 940, { solid: true, r: 60 })
  put('chapel', 335, finishY + 850, { solid: true, r: 40 })
  const village = [
    ['barn', -330, 640, 1],
    ['house', -150, 560, 0],
    ['house', -20, 640, 1],
    ['house', -500, 520, 2],
    ['house', 480, 520, 1],
    ['barn', 640, 660, 0],
    ['house', -660, 700, 0],
    ['house', 260, 800, 2],
    ['house', -230, 820, 1],
    ['house', 800, 520, 0],
    ['house', -860, 560, 1],
    ['barn', 20, 900, 1],
    ['house', 560, 860, 2],
    ['house', -560, 900, 0],
    ['house', 960, 700, 1],
    ['house', -1040, 720, 2],
  ]
  for (const [kind, x, dy, variant] of village) {
    put(kind, x, finishY + 240 + dy, { variant, solid: true, r: 40, flip: x < 0 })
  }

  // The last slope runs past the first houses, street lamps and the big oaks of the Paradisli
  const last = stages[3]
  for (let y = last.start + 500; y < finishY - 100; y += 430) {
    for (const s of [-1, 1]) {
      const edge = centre(y) + s * (width(y) + 40)
      put('lamp', edge, y + (s > 0 ? 200 : 0), { solid: true, r: 5, flip: s > 0 })
      if (rng.chance(0.62)) {
        const kind = rng.chance(0.3) ? 'barn' : 'house'
        put(kind, edge + s * rng.range(150, 260), y + rng.range(-60, 120), {
          solid: true,
          r: 46,
          variant: rng.int(0, 2),
          flip: rng.chance(0.5),
        })
      }
    }
  }
  const oakY = last.start + 2300
  put('oak', centre(oakY) - (width(oakY) + 130), oakY, { solid: true, r: 22 })
  put('oak', centre(oakY + 170) - (width(oakY + 170) + 330), oakY + 170, {
    solid: true,
    r: 22,
    flip: true,
  })
  put('hut', centre(oakY + 60) - (width(oakY + 60) + 235), oakY + 60, { solid: true, r: 44 })

  const built = objects.filter((o) =>
    ['house', 'barn', 'oak', 'hut', 'camp', 'church', 'chapel'].includes(o.kind),
  )

  // 7. Forest and relief beside the piste
  const CELL = 88
  for (let gy = -LEAD_IN + 100; gy < finishY + LEAD_OUT; gy += CELL) {
    const stage = stageAt(gy)
    // above the tree line there is only snow and rock
    const treeline = smooth(clamp((gy - 500) / 2600, 0, 1))
    const cover = { blue: 0.42 * treeline, red: 0.6, black: 0.78, yellow: 0.3 }[stage.id]
    const village = gy > finishY - 200
    for (let gx = -1500; gx < 1500; gx += CELL) {
      const x = gx + rng.range(4, CELL - 4)
      const y = gy + rng.range(4, CELL - 4)
      const roll = rng.next()
      const variant = rng.next()
      const c = centre(y)
      const beyond = Math.abs(x - c) - width(y)
      if (beyond < 34) continue
      const density = noise(x / 420 + 40, y / 520 + 40)
      const edge = beyond < 170 ? 0.12 : 0
      if (village ? roll > 0.14 : roll > cover * clamp(density * 2.1 - 0.45 + edge, 0, 1)) {
        if (roll > 0.985 - (1 - treeline) * 0.05) {
          put('rock', x, y, { solid: true, r: 18, scale: 1 + variant * 0.7, flip: variant > 0.5 })
        }
        continue
      }
      if (built.some((o) => Math.abs(o.x - x) < 120 && Math.abs(o.y - y) < 110)) continue
      const road = decals.some((d) => d.kind === 'road' && Math.abs(d.y - y) < 70)
      if (road) continue
      const bare = stage.id === 'yellow' && variant > 0.35
      const scale = 0.85 + variant * 0.6
      put(bare ? 'bare' : 'fir', x, y, {
        solid: true,
        r: 11 * scale,
        scale,
        flip: roll * 1000 - Math.floor(roll * 1000) > 0.5,
      })
    }
  }
  for (let y = -LEAD_IN; y < finishY + LEAD_OUT; y += 190) {
    for (let n = 0; n < 5; n++) {
      decals.push({
        kind: 'drift',
        x: rng.range(-1500, 1500),
        y: y + rng.range(0, 190),
        scale: rng.range(0.6, 1.7),
        flip: rng.chance(0.5),
      })
    }
  }

  objects.sort((a, b) => a.y - b.y)
  decals.sort((a, b) => a.y - b.y)
  movers.sort((a, b) => a.y0 - b.y0)

  return {
    seed,
    finishY,
    stages,
    segments,
    objects,
    movers,
    decals,
    centre,
    width,
    line,
    stageAt,
    altitudeAt,
  }
}

/** Where the groomer drives at height y: along the edge of the piste. */
export const laneX = (course, mover, y) => course.centre(y) + mover.lane * (course.width(y) - LANE)

/** Index of the first item at or below `y` in a list sorted by y. */
export function firstBelow(list, y) {
  let lo = 0
  let hi = list.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (list[mid].y < y) lo = mid + 1
    else hi = mid
  }
  return lo
}
