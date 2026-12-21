// The slope without a browser: is it fair, is it the same for everybody, does it end?
// Run with: bun test src/game
import { describe, expect, test } from 'bun:test'
import { createBot } from './bot.js'
import { BOTTOM_M, POINTS, SKIER_R, STEP, TOP_M } from './constants.js'
import { createCourse } from './course.js'
import { formatPoints, formatTime, RANKS, rankFor, shareText } from './results.js'
import { createRng } from './rng.js'
import { createState, MODE, start, update } from './sim.js'

const STRAIGHT = { steer: 0, tuck: false, brake: false }
const SEEDS = [1, 7, 42, 20261221, 20270307]

/** Runs until `done(state)` or the time is up and returns everything that happened. */
function run(state, drive, done = (s) => s.mode === MODE.FINISH, limit = 180) {
  const events = []
  const until = state.clock + limit
  while (!done(state) && state.clock < until) {
    update(state, drive(state), STEP)
    events.push(...state.events)
    state.events.length = 0
  }
  return events
}

function descend(seed, skill = 1) {
  const state = createState(seed)
  start(state)
  const events = run(state, createBot({ skill, rng: createRng(seed) }))
  return { state, events }
}

/** A skier on an empty stretch, about to meet exactly one object. */
function meeting(object, { dx = 0, distance = 60, speed = 400 } = {}) {
  const state = createState(5)
  start(state)
  state.course.objects = [{ r: 10, ...object, x: state.x, y: state.y + distance }]
  state.course.movers = []
  state.next = 0
  state.x += dx
  state.speed = speed
  state.events.length = 0
  return state
}

const types = (events) => events.map((event) => event.type)

describe('random numbers', () => {
  test('same seed, same sequence, always within range', () => {
    const [a, b, c] = [createRng(3), createRng(3), createRng(4)]
    const draw = (rng) => Array.from({ length: 50 }, () => rng.next())
    const first = draw(a)
    expect(draw(b)).toEqual(first)
    expect(draw(c)).not.toEqual(first)
    expect(first.every((n) => n >= 0 && n < 1)).toBe(true)
  })
})

describe('the slope', () => {
  test('is the same for everybody who skis it on the same day', () => {
    const facts = (seed) =>
      createCourse(seed).objects.map((o) => `${o.kind} ${o.x.toFixed(3)} ${o.y.toFixed(3)}`)
    expect(facts(20261221)).toEqual(facts(20261221))
    expect(facts(20261221)).not.toEqual(facts(20261222))
  })

  test('runs from the summit to the village through all four colours', () => {
    const course = createCourse(1)
    expect(Math.round(course.altitudeAt(0))).toBe(TOP_M)
    expect(Math.round(course.altitudeAt(course.finishY))).toBe(BOTTOM_M)
    const stages = new Set()
    for (let y = 0; y < course.finishY; y += 100) stages.add(course.stageAt(y).id)
    expect([...stages]).toEqual(['blue', 'red', 'black', 'yellow'])
  })

  for (const seed of SEEDS) {
    test(`seed ${seed}: sorted, seven gnomes, and always a way through`, () => {
      const { objects, line, finishY } = createCourse(seed)
      expect(objects.every((o, i) => !i || objects[i - 1].y <= o.y)).toBe(true)
      expect(objects.filter((o) => o.kind === 'gnome')).toHaveLength(7)
      const blocking = objects.filter(
        (o) => o.solid && o.y > 0 && o.y < finishY && Math.abs(line(o.y) - o.x) < o.r + SKIER_R,
      )
      expect(blocking).toEqual([])
    })
  }
})

describe('a run', () => {
  test('is reproducible down to the last point', () => {
    const [a, b] = [descend(42, 0.5), descend(42, 0.5)]
    expect(a.state.time).toBe(b.state.time)
    expect(a.state.score).toBe(b.state.score)
    expect(a.state.stats).toEqual(b.state.stats)
    expect(types(a.events)).toEqual(types(b.events))
  })

  test('nothing moves before the start', () => {
    const state = createState(1)
    update(state, STRAIGHT, STEP)
    expect([state.y, state.time, state.score]).toEqual([0, 0, 0])
  })

  test('takes a good skier a bit more than a minute, without a fall', () => {
    for (const seed of SEEDS) {
      const { state } = descend(seed)
      expect(state.mode).toBe(MODE.FINISH)
      expect(state.time).toBeGreaterThan(60)
      expect(state.time).toBeLessThan(80)
      expect(state.stats.crashes).toBe(0)
    }
  })

  test('ends in the village for everybody else, too', () => {
    for (const seed of SEEDS) {
      const good = descend(seed).state
      const { state } = descend(seed, 0)
      expect(state.mode).toBe(MODE.FINISH)
      expect(state.time).toBeLessThan(130)
      expect(state.score).toBeLessThan(good.score)
    }
  })

  test('even without touching anything', () => {
    const state = createState(9)
    start(state)
    run(state, () => STRAIGHT)
    expect(state.mode).toBe(MODE.FINISH)
  })
})

describe('on the way down', () => {
  test('a tree costs points and time, then it goes on', () => {
    const state = meeting({ kind: 'fir', solid: true })
    state.score = 500
    const fall = run(
      state,
      () => STRAIGHT,
      (s) => s.mode === MODE.CRASH,
      1,
    )
    expect(types(fall)).toContain('crash')
    expect(state.score).toBe(500 + POINTS.crash)
    const after = run(
      state,
      () => STRAIGHT,
      (s) => s.mode === MODE.SKI,
      3,
    )
    expect(types(after)).toContain('up')
    const { y } = state
    run(
      state,
      () => STRAIGHT,
      () => false,
      1,
    )
    expect(state.y).toBeGreaterThan(y + 100)
    expect(state.stats.crashes).toBe(1)
  })

  test('the score never drops below zero', () => {
    const state = meeting({ kind: 'rock', solid: true })
    run(
      state,
      () => STRAIGHT,
      (s) => s.mode === MODE.CRASH,
      1,
    )
    expect(state.score).toBe(0)
  })

  test('a beanie takes exactly one hit', () => {
    const state = meeting({ kind: 'fir', solid: true })
    state.beanie = true
    const events = types(
      run(
        state,
        () => STRAIGHT,
        () => false,
        0.5,
      ),
    )
    expect(events).toContain('saved')
    expect(events).not.toContain('crash')
    expect(state.beanie).toBe(false)
  })

  test('just missing a tree pays, passing it at a distance does not', () => {
    const near = meeting({ kind: 'fir', solid: true }, { dx: 10 + SKIER_R + 12 })
    expect(
      types(
        run(
          near,
          () => STRAIGHT,
          () => false,
          0.6,
        ),
      ),
    ).toContain('near')
    const far = meeting({ kind: 'fir', solid: true }, { dx: 110 })
    expect(
      types(
        run(
          far,
          () => STRAIGHT,
          () => false,
          0.6,
        ),
      ),
    ).not.toContain('near')
  })

  test('a jump goes over the tree behind it', () => {
    const state = meeting({ kind: 'ramp', size: 'big' }, { speed: 500 })
    const [ramp] = state.course.objects
    state.course.objects.push({ kind: 'fir', solid: true, r: 10, x: ramp.x, y: ramp.y + 200 })
    const events = run(
      state,
      () => STRAIGHT,
      () => false,
      2,
    )
    expect(types(events)).toContain('jump')
    expect(types(events)).not.toContain('crash')
    const landing = events.find((event) => event.type === 'land')
    expect(landing.data).toBeGreaterThan(0.8)
    expect(state.score).toBeGreaterThanOrEqual(landing.value)
  })

  test('five good things in a row double the points', () => {
    const state = meeting({ kind: 'can' })
    const [can] = state.course.objects
    state.course.objects = [1, 2, 3, 4, 5].map((i) => ({ ...can, y: can.y + i * 40 }))
    run(
      state,
      () => STRAIGHT,
      () => false,
      1,
    )
    expect(state.stats.cans).toBe(5)
    expect(state.multiplier).toBe(2)
    expect(state.score).toBe(4 * POINTS.can + 2 * POINTS.can)
  })

  test('a gate counts between the poles, not next to them', () => {
    const through = (dx) => {
      const state = meeting({ kind: 'gate' })
      const [{ x, y }] = state.course.objects
      const gate = { x, y, half: 50, index: 0, count: 2, crossX: null }
      gate.series = [gate, { hit: false }]
      state.course.objects = [-1, 1].map((side) => ({
        kind: 'gate',
        soft: true,
        r: 5,
        x: x + side * 50,
        y,
        side,
        gate,
      }))
      state.x += dx
      // Swinging back between the poles once it is over must not help
      const drive = (s) => ({ ...STRAIGHT, steer: s.y > y ? -Math.sign(dx) : 0 })
      return types(run(state, drive, () => false, 0.8))
    }
    expect(through(20)).toContain('gate')
    expect(through(64)).toContain('gatemiss')
    expect(through(64)).not.toContain('gate')
  })
})

describe('the result', () => {
  test('formats time and points the Swiss way', () => {
    expect(formatTime(0)).toBe('0:00.0')
    expect(formatTime(69.87)).toBe('1:09.8')
    expect(formatPoints(4120)).toBe('4’120')
    expect(formatPoints(980)).toBe('980')
  })

  test('has a rank for everybody', () => {
    expect(rankFor(0)).toBe(RANKS[0])
    expect(rankFor(RANKS[3].min - 1)).toBe(RANKS[2])
    expect(rankFor(RANKS[3].min)).toBe(RANKS[3])
    expect(rankFor(1e6)).toBe(RANKS.at(-1))
  })

  test('can be shared', () => {
    const { state } = descend(1)
    const text = shareText({ ...state, rank: rankFor(state.score) })
    expect(text).toContain(formatPoints(state.score))
    expect(text).toContain('Ohne Sturz')
  })
})
