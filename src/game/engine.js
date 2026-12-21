// Ties it together: loop with fixed time step, input, countdown, pause. Loaded on demand by
// RaceSection.vue, which gets everything it has to show through the callbacks.

import { SPRITES } from './art.js'
import { createBot } from './bot.js'
import { STEP } from './constants.js'
import { css, lightAt } from './light.js'
import { noteFor } from './notes.js'
import { createRenderer } from './renderer.js'
import { createState, MODE, start, update } from './sim.js'
import { createSound } from './sound.js'

const HUD_INTERVAL = 0.08
const COUNT_STEP = 0.62
const ATTRACT = { seed: 27, from: 640, to: 13500, light: 0.17 }

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))

/**
 * callbacks: onHud(state), onCount(3…0), onEvent(event), onPause(), onOver(state)
 * Phases: rest → attract → (count → run ⇄ paused → over)
 */
export function createRace(canvas, callbacks = {}, { calm = false } = {}) {
  const renderer = createRenderer(canvas, { calm })
  const sound = createSound()
  const bot = createBot()
  const input = { steer: 0, tuck: false, brake: false, direct: false }
  const keys = { left: false, right: false, up: false, down: false }
  const pointer = { active: false, id: -1, x: 0 }
  const before = { x: 0, y: 0, z: 0, heading: 0 }

  let phase = 'rest'
  let afterCount = false // the countdown also runs when you come back from a break
  let state = null
  let frame = 0
  let last = 0
  let debt = 0
  let hudLeft = 0
  let count = 0
  let countLeft = 0
  let quality = 2
  let slow = 0
  let demoPaused = false
  let autopilot = false

  function resize() {
    const { clientWidth, clientHeight } = canvas
    if (!clientWidth || !clientHeight) return
    const playing = phase !== 'rest' && phase !== 'attract'
    const portrait = clientHeight > clientWidth
    const visible = playing ? (portrait ? 1000 : 860) : portrait ? 760 : 740
    renderer.resize(
      clientWidth,
      clientHeight,
      Math.min(window.devicePixelRatio || 1, quality),
      visible,
    )
    if (state && !frame) draw(0)
  }

  const remember = () => {
    before.x = state.x
    before.y = state.y
    before.z = state.z
    before.heading = state.heading
  }

  const draw = (dt) => renderer.render(state, before, frame ? debt / STEP : 1, dt)

  function readInput() {
    if (autopilot || phase === 'attract') return bot(state)
    input.tuck = keys.down
    input.brake = keys.up
    input.direct = pointer.active
    if (pointer.active) {
      // steer towards the finger, looking a little ahead so it does not swing past
      const drift = state.x + Math.sin(state.course0) * state.speed * 0.14
      input.steer = clamp((renderer.toWorldX(pointer.x) - drift) / 115, -1, 1)
    } else {
      input.steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0)
    }
    return input
  }

  function step() {
    remember()
    update(state, readInput(), STEP)
    if (!state.events.length) return
    for (const event of state.events) {
      react(event)
      if (phase !== 'attract') callbacks.onEvent?.(event)
    }
    state.events.length = 0
  }

  function react(event) {
    const { type, x, y } = event
    if (type === 'crash') {
      renderer.shake(13)
      renderer.burst(x, y, 60, 230, 10)
    } else if (type === 'land') {
      renderer.shake(event.data > 1 ? 7 : 2)
      renderer.burst(x, y, event.data > 0.7 ? 34 : 14, 170)
    } else if (type === 'saved' || type === 'gnomehit' || type === 'lift') {
      renderer.burst(x, y, 26, 170, 8)
    }
    if (phase === 'attract') return
    sound.event(event)
    const note = noteFor(event)
    if (note) renderer.note(note[0], x, y - 66 - (state.z > 0 ? state.z : 0), note[1], note[2])
  }

  function tick(now) {
    frame = requestAnimationFrame(tick)
    const elapsed = Math.min(0.1, (now - last) / 1000 || 0)
    last = now
    watchSpeed(elapsed)

    if (phase === 'count') {
      countLeft -= elapsed
      if (countLeft <= 0) {
        count--
        countLeft = COUNT_STEP
        callbacks.onCount?.(count)
        sound.count(count)
        if (count <= 0) {
          phase = 'run'
          if (!afterCount) start(state)
        }
      }
    } else if (phase !== 'paused') {
      debt += elapsed
      while (debt >= STEP) {
        debt -= STEP
        step()
      }
    }
    draw(phase === 'paused' ? 0 : elapsed)

    hudLeft -= elapsed
    if (hudLeft <= 0 && phase !== 'attract') {
      hudLeft = HUD_INTERVAL
      sound.motion(state, phase === 'run')
      callbacks.onHud?.(state)
    }
    if (phase === 'run' && state.mode === MODE.FINISH && state.finishTime > 2.3) {
      phase = 'over'
      callbacks.onHud?.(state)
      callbacks.onOver?.(state)
    }
    if (phase === 'attract' && state.y > ATTRACT.to) newDemo()
  }

  /** Too slow for this many pixels? Then fewer pixels. */
  function watchSpeed(elapsed) {
    if (phase !== 'run' || elapsed <= 0) return
    slow = clamp(slow + (elapsed > 0.024 ? 1 : -1.5), 0, 60)
    if (slow < 50 || quality <= 1) return
    quality = quality > 1.5 ? 1.5 : 1
    slow = 0
    resize()
  }

  function run() {
    if (frame) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  function rest() {
    cancelAnimationFrame(frame)
    frame = 0
  }

  function newDemo() {
    state = createState(ATTRACT.seed, { startY: ATTRACT.from })
    start(state)
    state.speed = 380
    renderer.reset(state, { light: ATTRACT.light })
    // A few swings before anyone looks, so there are already tracks in the snow
    for (let i = 0; i < 300; i++) {
      update(state, bot(state), STEP)
      if (i % 4 === 0) renderer.observe(state, STEP * 4)
    }
    state.events.length = 0
    remember()
  }

  function attract() {
    if (phase !== 'attract') {
      phase = 'attract'
      sound.quiet()
      autopilot = false
      debt = 0
      newDemo()
      resize()
    }
    if (calm || demoPaused) {
      rest()
      draw(0)
    } else run()
  }

  function play(seed) {
    phase = 'count'
    afterCount = false
    autopilot = false
    state = createState(seed, { startY: 0 })
    debt = 0
    slow = 0
    remember()
    renderer.reset(state)
    release()
    resize()
    count = 3
    countLeft = COUNT_STEP + 0.25
    callbacks.onCount?.(count)
    callbacks.onHud?.(state)
    sound.count(count)
    run()
  }

  function pause() {
    if (phase !== 'run' && phase !== 'count') return false
    if (phase === 'run' && state.mode === MODE.FINISH) return false
    afterCount = phase === 'run' || afterCount
    phase = 'paused'
    release()
    sound.quiet()
    callbacks.onPause?.()
    return true
  }

  function resume() {
    if (phase !== 'paused') return
    phase = 'count'
    count = 3
    countLeft = COUNT_STEP
    callbacks.onCount?.(count)
  }

  /* --- Input ---------------------------------------------------------------- */

  function release() {
    keys.left = keys.right = keys.up = keys.down = false
    pointer.active = false
    pointer.id = -1
  }

  function onKey(event) {
    if (phase !== 'run' && phase !== 'count') return
    const name = KEYS[event.key]
    if (!name || event.ctrlKey || event.metaKey || event.altKey) return
    // Space belongs to the pause button when that has the focus
    const pressing = event.key === ' ' && event.target.closest?.('button')
    if (!pressing) event.preventDefault() // no page scrolling while skiing
    keys[name] = event.type === 'keydown' && !pressing
    if (keys[name]) pointer.active = false
  }

  function onPointerDown(event) {
    if (phase !== 'run' && phase !== 'count') return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.preventDefault()
    pointer.active = true
    pointer.id = event.pointerId
    onPointerMove(event)
    try {
      canvas.setPointerCapture(event.pointerId)
    } catch {
      // the finger is already gone again
    }
  }

  function onPointerMove(event) {
    if (event.pointerId !== pointer.id) return
    pointer.x = event.clientX - canvas.getBoundingClientRect().left
  }

  function onPointerUp(event) {
    if (event.pointerId !== pointer.id) return
    pointer.active = false
    pointer.id = -1
  }

  const onHidden = () => document.hidden && pause()

  window.addEventListener('keydown', onKey)
  window.addEventListener('keyup', onKey)
  window.addEventListener('blur', pause)
  document.addEventListener('visibilitychange', onHidden)
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerUp)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)

  return {
    attract,
    rest,
    play,
    pause,
    resume,
    resize,
    /** Freeze or continue the demo behind the start panel. */
    setDemoPaused(value) {
      demoPaused = value
      if (phase === 'attract') attract()
    },
    setCalm(value) {
      calm = value
      renderer.setCalm(value)
      if (phase === 'attract') attract()
    },
    setSound: (value) => sound.set(value),
    get phase() {
      return phase
    },
    get state() {
      return state
    },
    /** For playtests: lets the bot drive and jumps ahead to a point on the slope. */
    playtest(untilY, { drive = true } = {}) {
      if (phase === 'count') {
        phase = 'run'
        start(state)
        callbacks.onCount?.(0)
      }
      autopilot = drive
      while (state.y < untilY && state.mode !== MODE.FINISH) {
        update(state, bot(state), STEP)
        renderer.observe(state, STEP)
        state.events.length = 0
      }
      remember()
    },
    destroy() {
      rest()
      sound.destroy()
      observer.disconnect()
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
      window.removeEventListener('blur', pause)
      document.removeEventListener('visibilitychange', onHidden)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerUp)
    },
  }
}

/**
 * Puts one of the sprites into the snow of the legend below the slope, with its evening shadow. The
 * canvas gets its size in world units (--w and, below the ground, --below) and CSS decides how
 * large a unit is: that way a car stays as much larger than a can as it should be.
 */
export function drawIcon(canvas, name) {
  const { bounds, draw } = SPRITES[name]
  const [left, top, right, bottom] = bounds
  const [dx, dy] = name.startsWith('ramp') ? [0, 0] : [1.5, 0.34]
  const width = right - left - dx * top
  const below = Math.max(bottom, -dy * top)
  const k = 1.5 * Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.ceil(width * k)
  canvas.height = Math.ceil((below - top) * k)
  canvas.style.setProperty('--w', width)
  canvas.style.setProperty('--below', below)
  const ctx = canvas.getContext('2d')
  ctx.lineJoin = 'round'
  if (dx) {
    ctx.setTransform(k, 0, -dx * k, -dy * k, -left * k, -top * k)
    draw(ctx)
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = css(lightAt(ATTRACT.light).shadow)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.globalCompositeOperation = 'source-over'
  }
  ctx.setTransform(k, 0, 0, k, -left * k, -top * k)
  draw(ctx)
}

const KEYS = {
  ArrowLeft: 'left',
  a: 'left',
  A: 'left',
  ArrowRight: 'right',
  d: 'right',
  D: 'right',
  ArrowUp: 'up',
  w: 'up',
  W: 'up',
  ArrowDown: 'down',
  s: 'down',
  S: 'down',
  ' ': 'down',
}
