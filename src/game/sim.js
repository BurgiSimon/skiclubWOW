// The game itself, without a single pixel: update(state, input, dt) with a fixed time step.
// Input is { steer: -1…1, tuck, brake }. What happened during a step ends up in state.events,
// which the renderer, the sound and the HUD read and the engine empties once per frame.

import {
  COMBO_WINDOW,
  GRAVITY,
  MAX_MULTIPLIER,
  PAR_TIME,
  POINTS,
  RAMPS,
  SKIER_R,
} from './constants.js'
import { createCourse, firstBelow, laneX } from './course.js'

export const MODE = {
  READY: 'ready',
  SKI: 'ski',
  CRASH: 'crash',
  LIFT: 'lift',
  FINISH: 'finish',
}

const MAX_HEADING = 1.08 // ~62°: steeper than that and you would stand still
const KEY_RATE = 2.6 // full lock after not quite half a second
const TUCK_AFTER = 0.55
const CRASH_TIME = 1.3
const LIFT_TIME = 1.7
const SPIN_TIME = 0.6

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const ease = (rate, dt) => 1 - Math.exp(-rate * dt)

export function createState(seed, { startY = 0 } = {}) {
  const course = createCourse(seed)
  return {
    course,
    mode: MODE.READY,
    time: 0,
    clock: 0,
    events: [],

    x: course.line(startY),
    y: startY,
    z: 0,
    vz: 0,
    speed: 0,
    heading: 0,
    turn: 0, // angular velocity of the skis
    course0: 0, // direction the skier really moves in, always a little behind the skis
    skid: 0,
    steer: 0,
    straight: 0,
    tuck: false,
    brake: false,
    offPiste: false,

    airTime: 0,
    spin: 0,
    spinDir: 0,
    spinTime: 0,
    spins: 0,

    crashTime: 0,
    safe: 0, // seconds without collisions after getting up
    beanie: false,
    lift: null,
    liftTime: 0,
    finishTime: 0,
    stopSide: 1,

    score: 0,
    combo: 0,
    multiplier: 1,
    comboLeft: 0,
    stats: {
      cans: 0,
      beers: 0,
      beanies: 0,
      gates: 0,
      slaloms: 0,
      gnomes: 0,
      near: 0,
      crashes: 0,
      airMax: 0,
      spins: 0,
      lifts: 0,
      topSpeed: 0,
      timeBonus: 0,
      cleanBonus: 0,
    },

    stage: course.stageAt(startY).id,
    next: firstBelow(course.objects, startY), // first object not passed yet
  }
}

export function start(state) {
  if (state.mode !== MODE.READY) return
  state.mode = MODE.SKI
  state.speed = 170 // a good push out of the start hut
  emit(state, 'start', state.x, state.y)
}

function emit(state, type, x, y, value = 0, data = null) {
  state.events.push({ type, x, y, value, data })
}

/** Points for something done well: feeds the combo and is multiplied by it. */
function award(state, type, base, x, y, data = null) {
  state.combo++
  state.comboLeft = COMBO_WINDOW
  state.multiplier = Math.min(MAX_MULTIPLIER, 1 + Math.floor(state.combo / 5))
  const points = base * state.multiplier
  state.score += points
  emit(state, type, x, y, points, data)
}

function breakCombo(state) {
  state.combo = 0
  state.multiplier = 1
  state.comboLeft = 0
}

function crash(state, object) {
  if (state.safe > 0) return
  if (state.beanie) {
    // Eine Mütze. Eine NEUE. It takes the hit.
    state.beanie = false
    state.safe = 1.3
    state.speed *= 0.72
    emit(state, 'saved', state.x, state.y, 0, object)
    return
  }
  state.mode = MODE.CRASH
  state.crashTime = 0
  state.stats.crashes++
  state.speed = Math.min(state.speed, 300) * 0.7
  state.score = Math.max(0, state.score + POINTS.crash)
  state.z = 0
  state.vz = 0
  state.spin = 0
  state.spinDir = 0
  breakCombo(state)
  emit(state, 'crash', state.x, state.y, POINTS.crash, object)
}

export function update(state, input, dt) {
  if (state.mode === MODE.READY) return
  state.clock += dt
  moveMovers(state)

  if (state.mode === MODE.FINISH) return coast(state, dt)

  state.time += dt
  if (state.comboLeft > 0) {
    state.comboLeft -= dt
    if (state.comboLeft <= 0) breakCombo(state)
  }

  if (state.mode === MODE.CRASH) tumble(state, dt)
  else if (state.mode === MODE.LIFT) ride(state, dt)
  else ski(state, input, dt)

  const stage = state.course.stageAt(state.y).id
  if (stage !== state.stage) {
    state.stage = stage
    emit(state, 'stage', state.x, state.y, 0, stage)
  }
  if (state.y >= state.course.finishY) finish(state)
}

function ski(state, input, dt) {
  const { course } = state
  const stage = course.stageAt(state.y)
  const grounded = state.z <= 0

  const wanted = clamp(input.steer, -1, 1)
  if (input.direct) {
    state.steer += (wanted - state.steer) * ease(16, dt)
  } else {
    // A key is on or off, a turn is not: a tap is a small swing, holding it down a big one
    const rate = !wanted ? 6 : wanted * state.steer < 0 ? 9 : KEY_RATE
    state.steer += clamp(wanted - state.steer, -rate * dt, rate * dt)
  }

  // Beyond the ropes the skis turn back by themselves
  const beyond = state.x - course.centre(state.y)
  const limit = course.width(state.y) + 380
  let steer = state.steer
  if (Math.abs(beyond) > limit && Math.sign(steer) === Math.sign(beyond)) steer = -steer * 0.4

  state.offPiste = Math.abs(beyond) > course.width(state.y) + 8
  state.brake = !!input.brake && grounded
  if (Math.abs(state.heading) < 0.2 && Math.abs(input.steer) < 0.25) state.straight += dt
  else state.straight = 0
  state.tuck = grounded && !state.brake && (!!input.tuck || state.straight > TUCK_AFTER)

  if (grounded) {
    // Skis: a damped spring towards the wanted heading, lazier the faster you go
    const stiffness = 62 - 22 * clamp(state.speed / 700, 0, 1)
    const target = steer * MAX_HEADING * (state.tuck ? 0.75 : 1)
    state.turn += ((target - state.heading) * stiffness - state.turn * 13) * dt
    state.heading += state.turn * dt
    // Body: follows the edges with a little slip. The slip is what sprays.
    const grip = state.offPiste ? 6 : 9.5
    state.course0 += (state.heading - state.course0) * ease(grip, dt)
    state.skid = clamp(Math.abs(state.heading - state.course0) * 2.6, 0, 1)

    const vmax = stage.vmax * (state.tuck ? 1.17 : 1) * (state.offPiste ? 0.62 : 1)
    const pull = stage.pull * (state.offPiste ? 1.2 : 1)
    const ratio = state.speed / vmax
    let push = pull * (Math.cos(state.heading) - ratio * ratio)
    push -= state.skid * 150
    if (state.brake) push -= 420 * clamp((state.speed - 110) / 160, 0, 1)
    state.speed = Math.max(60, state.speed + push * dt)
  } else {
    fly(state, dt)
  }

  state.x += Math.sin(state.course0) * state.speed * dt
  state.y += Math.cos(state.course0) * state.speed * dt
  if (!grounded) state.x += state.steer * 70 * dt
  if (state.speed > state.stats.topSpeed) state.stats.topSpeed = state.speed
  if (state.safe > 0) state.safe -= dt

  collide(state)
}

function fly(state, dt) {
  state.airTime += dt
  state.vz -= GRAVITY * dt
  state.z += state.vz * dt
  state.skid = 0
  state.heading += (state.course0 - state.heading) * ease(3, dt)
  state.turn = 0

  const left =
    (state.vz + Math.sqrt(state.vz * state.vz + 2 * GRAVITY * Math.max(0, state.z))) / GRAVITY
  if (state.spinDir) {
    state.spinTime += dt
    const t = clamp(state.spinTime / SPIN_TIME, 0, 1)
    state.spin = state.spinDir * Math.PI * 2 * (t * t * (3 - 2 * t))
    if (t >= 1) {
      state.spinDir = 0
      state.spin = 0
      state.spins++
    }
  } else if (Math.abs(state.steer) > 0.5 && state.airTime > 0.06 && left > SPIN_TIME + 0.04) {
    state.spinDir = Math.sign(state.steer)
    state.spinTime = 0
  }

  if (state.z > 0) return
  // Landing
  state.z = 0
  state.vz = 0
  state.spin = 0
  state.spinDir = 0
  const air = state.airTime
  state.airTime = 0
  state.stats.airMax = Math.max(state.stats.airMax, air)
  if (state.spins) {
    state.stats.spins += state.spins
    award(state, 'spin', POINTS.spin * state.spins, state.x, state.y, state.spins)
    state.spins = 0
  }
  award(state, 'land', Math.round((air * POINTS.airPerSecond) / 10) * 10, state.x, state.y, air)
}

function tumble(state, dt) {
  state.crashTime += dt
  state.speed *= Math.exp(-2.6 * dt)
  state.skid = 0
  state.y += state.speed * dt
  state.x += Math.sin(state.course0) * state.speed * 0.5 * dt
  passObjects(state, false)
  if (state.crashTime < CRASH_TIME) return
  state.mode = MODE.SKI
  state.speed = 210
  state.heading = 0
  state.course0 = 0
  state.turn = 0
  state.straight = 0
  state.safe = 1.5
  emit(state, 'up', state.x, state.y)
}

/** Sitting in the open boot of the half ski lift. */
function ride(state, dt) {
  const car = state.lift
  state.liftTime += dt
  const t = state.liftTime / LIFT_TIME
  // It turns downhill, which is the only direction a half ski lift knows
  state.speed += (590 - state.speed) * ease(3, dt)
  car.y += state.speed * dt
  const target = state.course.line(car.y)
  car.x += (target - car.x) * ease(3.2, dt)
  state.x = car.x
  state.y = car.y - 40
  passObjects(state, false)
  if (t < 1) return
  state.mode = MODE.SKI
  state.lift = null
  car.done = true
  state.heading = 0
  state.course0 = 0
  state.safe = 1.1
  state.y -= 26
  emit(state, 'liftoff', state.x, state.y)
}

function moveMovers(state) {
  for (const m of state.course.movers) {
    if (m.startT < 0) {
      if (state.y > m.wakeAt && state.y < m.y0) m.startT = state.clock
      else continue
    }
    if (m === state.lift) continue
    const t = state.clock - m.startT
    const way = Math.min(m.travel, t * Math.hypot(m.vx, m.vy))
    const speed = Math.hypot(m.vx, m.vy)
    m.y = m.y0 + (m.vy / speed) * way
    // the groomer follows the edge of the piste, the car drives straight across
    m.x = m.lane ? laneX(state.course, m, m.y) : m.x0 + (m.vx / speed) * way
  }
}

function collide(state) {
  const { course, x, y, z } = state

  for (const m of course.movers) {
    if (m.startT < 0 || m.done || Math.abs(m.y - y) > 140) continue
    const dx = x - m.x
    const dy = y - m.y
    if (m.kind === 'car') {
      const forward = Math.sign(m.vx)
      const along = dx * forward // negative = behind the car, where the boot is open
      const height = z < 34
      if (height && along < -m.hw + 26 && along > -m.hw - 40 && Math.abs(dy) < m.hh + 20) {
        state.mode = MODE.LIFT
        state.lift = m
        state.liftTime = 0
        state.z = 0
        state.vz = 0
        state.airTime = 0
        m.passed = true
        state.stats.lifts++
        award(state, 'lift', POINTS.lift, x, y)
        return
      }
      if (height && Math.abs(dx) < m.hw + SKIER_R && Math.abs(dy) < m.hh + SKIER_R) {
        crash(state, m)
        if (state.mode === MODE.CRASH) return
      }
    } else if (z < 40 && Math.abs(dx) < m.hw + SKIER_R && Math.abs(dy) < m.hh + SKIER_R) {
      crash(state, m)
      if (state.mode === MODE.CRASH) return
    }
    if (!m.passed && dy > m.hh + 12) {
      m.passed = true
      if (Math.abs(dx) - m.hw < 60 && state.safe <= 0) nearMiss(state, m)
    }
  }
  passObjects(state, true)
}

function nearMiss(state, object) {
  state.stats.near++
  award(state, 'near', POINTS.near, state.x, state.y, object)
}

/** Checks everything around the skier once per step and ticks off what lies behind. */
function passObjects(state, active) {
  const { objects } = state.course
  const { x, y, z } = state
  for (let i = state.next; i < objects.length; i++) {
    const o = objects[i]
    if (o.y > y + 80) break
    if (o.gone) continue
    const dx = x - o.x
    const dy = y - o.y
    // Where the line between the poles is crossed decides, not where you are when they are gone
    if (o.kind === 'gate' && o.gate.crossX === null && dy >= 0) o.gate.crossX = x
    if (active && Math.abs(dx) < 130) touch(state, o, dx, dy, z)
    if (state.mode === MODE.CRASH && active) return
  }
  while (state.next < objects.length && objects[state.next].y < y - 70) {
    const o = objects[state.next++]
    if (active) leave(state, o)
  }
}

function touch(state, o, dx, dy, z) {
  const distance = Math.hypot(dx, dy)
  switch (o.kind) {
    case 'can':
    case 'beer':
    case 'beanie': {
      if (z > 46 || distance > o.r + SKIER_R) return
      o.gone = true
      if (o.kind === 'can') state.stats.cans++
      if (o.kind === 'beer') state.stats.beers++
      if (o.kind === 'beanie') {
        state.stats.beanies++
        state.beanie = true
      }
      award(state, o.kind, POINTS[o.kind], o.x, o.y)
      return
    }
    case 'ramp': {
      const ramp = RAMPS[o.size]
      if (z > 0 || o.used || dy < 0 || dy > 40 || Math.abs(dx) > ramp.half || state.speed < 150)
        return
      o.used = true
      state.vz = ramp.lift * state.speed + 40
      state.z = 0.01
      state.airTime = 0
      state.spins = 0
      emit(state, 'jump', state.x, state.y, state.vz, o)
      return
    }
    case 'gate':
    case 'pole':
      if (o.hit || z > 30 || distance > o.r + SKIER_R) return
      o.hit = Math.sign(o.x - state.x) || 1
      o.hitAt = state.clock
      emit(state, 'pole', o.x, o.y)
      return
    case 'gnome':
      if (o.hit || z > 24 || distance > o.r + SKIER_R) return
      o.hit = Math.sign(o.x - state.x) || 1
      o.hitAt = state.clock
      state.speed *= 0.78
      emit(state, 'gnomehit', o.x, o.y, 0, o)
      return
    default:
      if (!o.solid || z > 60) return
      if (o.kind === 'rock' && z > 14) return
      if (distance > o.r + SKIER_R) {
        o.nearest = Math.min(o.nearest ?? 1e9, distance - o.r - SKIER_R)
        return
      }
      if (state.safe > 0) return
      crash(state, o)
  }
}

/** The skier is past it: near miss? Gate passed? Gnome processed? */
function leave(state, o) {
  if (o.kind === 'gate') {
    const { gate } = o
    if (gate.done || o.side < 0) return // both poles leave together, count once
    gate.done = true
    if (Math.abs(gate.crossX - gate.x) > gate.half) {
      emit(state, 'gatemiss', state.x, state.y, 0, gate)
      return
    }
    gate.hit = true
    state.stats.gates++
    award(state, 'gate', POINTS.gate, state.x, state.y, gate)
    if (gate.index === gate.count - 1 && gate.series.every((g) => g.hit)) {
      state.stats.slaloms++
      award(state, 'slalom', POINTS.slalom, state.x, state.y)
    }
  } else if (o.kind === 'gnome') {
    if (o.hit || Math.abs(state.x - o.x) > 115) return
    state.stats.gnomes++
    award(state, 'gnome', POINTS.gnome, o.x, o.y, state.stats.gnomes)
    if (state.stats.gnomes === 7) award(state, 'gnomes', POINTS.gnomesAll, state.x, state.y)
  } else if (o.nearest < 34 && state.speed > 230 && state.mode === MODE.SKI && state.safe <= 0) {
    nearMiss(state, o)
  }
}

function finish(state) {
  state.mode = MODE.FINISH
  state.lift = null
  state.stats.timeBonus = Math.max(0, Math.round((PAR_TIME - state.time) * POINTS.secondUnderPar))
  state.stats.cleanBonus = state.stats.crashes ? 0 : POINTS.clean
  state.score += state.stats.timeBonus + state.stats.cleanBonus
  state.finishTime = 0
  state.stopSide = state.x > state.course.centre(state.y) ? -1 : 1
  emit(state, 'finish', state.x, state.y, state.score)
}

/** Behind the banner the skier stops on their own: a wide hockey stop in front of the village. */
function coast(state, dt) {
  state.finishTime += dt
  if (state.z > 0) {
    fly(state, dt)
  } else {
    const stopping = state.finishTime > 0.35
    const target = stopping ? state.stopSide * 1.45 : 0
    state.turn += ((target - state.heading) * 50 - state.turn * 13) * dt
    state.heading += state.turn * dt
    state.course0 += (state.heading * 0.35 - state.course0) * ease(5, dt)
    state.skid = stopping ? clamp(state.speed / 260, 0, 1) : 0
    state.tuck = false
    state.brake = false
    state.speed = Math.max(0, state.speed - (stopping ? 620 : 60) * dt)
  }
  state.x += Math.sin(state.course0) * state.speed * dt
  state.y += Math.cos(state.course0) * state.speed * dt
}
