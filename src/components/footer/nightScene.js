// Runs the footer's night panorama. Two canvases: `still` is painted once (plus the strips of
// corduroy the groomer has just finished), `live` carries what moves: snowfall, groomer, lights.

import { clamp, glowSprite, grain, seeded, tint } from './brush.js'
import { drawGroomer } from './groomer.js'
import { LANES, fieldY, lanePath, paintBank, paintCorduroy, paintNight } from './paintNight.js'

const GROOMER_SIZE = [0.56, 0.74, 0.98, 1.28]
const GROOMER_SPEED = [30, 40, 52, 66] // world units per second
const SNOW_OVER = 11 // seconds until fresh snow has covered the corduroy again

export function createNightScene({ still, live }) {
  const stillCtx = still.getContext('2d')
  const liveCtx = live.getContext('2d')
  const field = document.createElement('canvas') // the field as snowed in …
  let groomed = null // … and with corduroy everywhere

  let view = null // { dpr, scale, x, y, left, right, top, field, dusk, bottom, moon }
  let region = { y: 0, h: 0 } // the strip of `still` that field/groomed cover, in device px
  let alive = { windows: [], fire: null }
  let flakes = []
  let frame = 0
  let last = 0
  let time = 0
  let sprites = null
  let jobs = 0

  // The shift has already begun when you arrive: one lane done, the second under way
  const shift = { lane: 1, dir: 1, x: null, covering: 0, step: 0 }

  function world(ctx, v = view, offsetY = 0) {
    const k = v.dpr * v.scale
    ctx.setTransform(k, 0, 0, k, v.x * v.dpr, v.y * v.dpr - offsetY)
  }

  /**
   * Paints the scene for a layout (all in CSS px). Takes a few short steps instead of one long one,
   * so scrolling stays smooth. Resolves to false if a newer layout has overtaken this one.
   */
  async function resize({ width, height, horizon, bank, dusk, church, moon, scale }) {
    const job = ++jobs
    const breathe = async () => {
      await new Promise((resolve) => setTimeout(resolve))
      return job === jobs
    }
    const dpr = Math.min(window.devicePixelRatio || 1, width > 1000 ? 1.5 : 2)
    const next = {
      dpr,
      scale,
      x: church,
      y: horizon,
      left: -church / scale,
      right: (width - church) / scale,
      top: -horizon / scale,
      field: (bank - horizon) / scale,
      dusk: (dusk - horizon) / scale,
      bottom: (height - horizon) / scale,
      moon: (moon - church) / scale,
    }
    const canvasOf = (w, h) => {
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      return [canvas, canvas.getContext('2d')]
    }
    const strip = { y: Math.floor((horizon - 6) * dpr), h: Math.ceil((bank - horizon + 40) * dpr) }
    const [page, pageCtx] = canvasOf(Math.round(width * dpr), Math.round(height * dpr))

    world(pageCtx, next)
    const painter = paintNight(pageCtx, next)
    let part = painter.next()
    while (!part.done) {
      if (!(await breathe())) return false
      part = painter.next()
    }

    const [combed, combedCtx] = canvasOf(page.width, strip.h)
    combedCtx.drawImage(page, 0, -strip.y)
    world(combedCtx, next, strip.y)
    paintCorduroy(combedCtx, next)
    for (const [ctx, offset, h] of [
      [pageCtx, 0, page.height],
      [combedCtx, strip.y, strip.h],
    ]) {
      if (!(await breathe())) return false
      world(ctx, next, offset)
      paintBank(ctx, next, seeded(1291))
      grain(ctx, page.width, h, seeded(8), 0.25, offset)
    }
    if (!(await breathe())) return false

    // everything is ready: change the picture in one go
    view = next
    region = strip
    alive = part.value
    groomed = combed
    still.width = page.width
    still.height = page.height
    stillCtx.drawImage(page, 0, 0)
    field.width = page.width
    field.height = strip.h
    field.getContext('2d').drawImage(page, 0, -strip.y)
    live.width = page.width
    live.height = Math.round((bank + 24) * dpr)
    live.style.height = `${bank + 24}px`

    shift.x ??= view.left + (view.right - view.left) * 0.3
    shift.x = clamp(shift.x, view.left - 260, view.right + 260)
    if (!shift.covering) {
      for (let lane = 0; lane < shift.lane; lane++) uncover(lane, view.left - 10, view.right + 10)
      const start = shift.dir > 0 ? view.left - 10 : view.right + 10
      uncover(shift.lane, start, shift.x - shift.dir * 50 * GROOMER_SIZE[shift.lane])
    }

    sprites ??= {
      lamp: glowSprite(128, [
        [0, tint('#fff6dc', 1)],
        [0.35, tint('#ffe9b8', 0.5)],
        [1, tint('#ffe9b8', 0)],
      ]),
      warm: glowSprite(64, [
        [0, tint('#ffb35c', 0.8)],
        [1, tint('#ff8a2b', 0)],
      ]),
    }
    alive.windows.forEach((w, i) => {
      w.on = i % 2 === 0
      w.level = w.on ? 1 : 0
      w.next = time + 3 + Math.random() * 16
    })
    makeFlakes(width, bank)
    draw()
    return true
  }

  /** Copies finished corduroy between two world x into the still picture. */
  function uncover(lane, from, to) {
    const k = view.dpr * view.scale
    const a = clamp(Math.floor((Math.min(from, to) - view.left) * k), 0, still.width)
    const b = clamp(Math.ceil((Math.max(from, to) - view.left) * k), 0, still.width)
    if (b <= a) return
    stillCtx.save()
    world(stillCtx)
    stillCtx.clip(lanePath(view, lane))
    stillCtx.setTransform(1, 0, 0, 1, 0, 0)
    stillCtx.drawImage(groomed, a, 0, b - a, region.h, a, region.y, b - a, region.h)
    stillCtx.restore()
  }

  /* --- Snowfall ----------------------------------------------------------- */

  function makeFlakes(width, height) {
    const count = clamp(Math.round((width * height) / 9000), 45, 130)
    flakes = Array.from({ length: count }, () => {
      const near = Math.random() ** 2
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.7 + near * 1.9,
        speed: 13 + near * 30,
        phase: Math.random() * 6.3,
        sway: 5 + Math.random() * 14,
      }
    })
  }

  function drawFlakes(dt) {
    const { dpr } = view
    const width = still.width / dpr
    const height = live.height / dpr
    liveCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
    liveCtx.fillStyle = tint('#f4f8fc', 0.8)
    liveCtx.beginPath()
    for (const f of flakes) {
      f.y += f.speed * dt
      f.x += f.speed * 0.16 * dt
      if (f.y > height - 6) {
        f.y = -4
        f.x = Math.random() * width
      }
      const x = ((f.x + Math.sin(f.phase + time * 0.6) * f.sway + width) % width) + 0
      liveCtx.moveTo(x + f.r, f.y)
      liveCtx.arc(x, f.y, f.r, 0, Math.PI * 2)
    }
    liveCtx.fill()
  }

  /* --- Windows and fire --------------------------------------------------- */

  function drawLights(dt) {
    for (const w of alive.windows) {
      if (time > w.next) {
        w.on = !w.on
        w.next = time + 7 + Math.random() * 22
      }
      w.level = clamp(w.level + (w.on ? dt : -dt) * 2.2, 0, 1)
      if (w.level === 0) continue
      liveCtx.globalAlpha = w.level
      liveCtx.fillStyle = '#ffce77'
      liveCtx.fillRect(w.x, w.y, w.w, w.h)
      liveCtx.fillStyle = tint('#5b3410', 0.85)
      liveCtx.fillRect(w.x + w.w / 2 - 0.35, w.y, 0.7, w.h)
      liveCtx.fillRect(w.x, w.y + w.h * 0.42, w.w, 0.7)
      liveCtx.globalAlpha = w.level * 0.5
      liveCtx.drawImage(sprites.warm, w.x + w.w / 2 - 15, w.y + w.h / 2 - 15, 30, 30)
    }
    const { x, y } = alive.fire
    const flicker = 0.78 + 0.13 * Math.sin(time * 9) + 0.09 * Math.sin(time * 23.7)
    liveCtx.globalAlpha = flicker * 0.75
    liveCtx.drawImage(sprites.warm, x - 34, y - 32, 68, 56)
    liveCtx.globalAlpha = 1
    for (const [dx, h, colour, speed] of [
      [-2.6, 9, '#ff7a1f', 7],
      [2.4, 8, '#ff9b45', 8.3],
      [0, 12, '#ffcf6a', 10.1],
    ]) {
      const tip = h * (0.78 + 0.22 * Math.sin(time * speed + dx))
      liveCtx.fillStyle = colour
      liveCtx.beginPath()
      liveCtx.moveTo(x + dx - 2.6, y)
      liveCtx.quadraticCurveTo(
        x + dx - 2.4,
        y - tip * 0.5,
        x + dx + Math.sin(time * speed * 0.7),
        y - tip,
      )
      liveCtx.quadraticCurveTo(x + dx + 2.6, y - tip * 0.45, x + dx + 2.6, y)
      liveCtx.fill()
    }
  }

  /* --- Groomer ------------------------------------------------------------ */

  function drive(dt) {
    if (shift.covering > 0) {
      snowOver(dt)
      return
    }
    const size = GROOMER_SIZE[shift.lane]
    const before = shift.x
    shift.x += shift.dir * GROOMER_SPEED[shift.lane] * dt
    const tail = -shift.dir * 50 * size
    uncover(shift.lane, before + tail - shift.dir * 3, shift.x + tail)
    const gone = 80 * size
    if (shift.dir > 0 ? shift.x < view.right + gone : shift.x > view.left - gone) return
    shift.dir *= -1
    shift.lane += 1
    if (shift.lane === LANES.length) {
      shift.lane = 0
      shift.covering = SNOW_OVER
      shift.step = 0
    }
    // turn round out of sight, far enough for the headlights to come into the picture first
    const away = 200 * GROOMER_SIZE[shift.lane]
    shift.x = shift.dir > 0 ? view.left - away : view.right + away
  }

  // Fresh snow, laid on in a dozen thin coats (many faint ones would never quite add up in 8 bit)
  function snowOver(dt) {
    shift.covering -= dt
    const step = Math.floor((1 - Math.max(0, shift.covering) / SNOW_OVER) * 14)
    if (step === shift.step) return
    shift.step = step
    stillCtx.save()
    stillCtx.setTransform(1, 0, 0, 1, 0, 0)
    stillCtx.globalAlpha = shift.covering <= 0 ? 1 : 0.24
    stillCtx.drawImage(field, 0, region.y)
    stillCtx.restore()
  }

  function drawShift() {
    if (shift.covering > 0) return
    const { lane, x, dir } = shift
    const size = GROOMER_SIZE[lane]
    const [v0, v1] = LANES[lane]
    const v = v0 + (v1 - v0) * 0.72
    const y = fieldY(view, x, v)
    const pitch = (fieldY(view, x + 30, v) - fieldY(view, x - 30, v)) / 60

    liveCtx.save()
    liveCtx.translate(x, y)
    liveCtx.scale(dir * size, size)
    liveCtx.rotate(pitch * dir)

    // light in front: a pool on the snow and the beam itself
    liveCtx.save()
    liveCtx.globalCompositeOperation = 'screen'
    liveCtx.globalAlpha = 0.95
    liveCtx.drawImage(sprites.lamp, 40, -22, 250, 46)
    liveCtx.globalAlpha = 0.6
    liveCtx.drawImage(sprites.lamp, 30, -14, 120, 30)
    liveCtx.globalAlpha = 1
    const beam = liveCtx.createLinearGradient(26, 0, 200, 0)
    beam.addColorStop(0, tint('#fff2cf', 0.42))
    beam.addColorStop(1, tint('#fff2cf', 0))
    liveCtx.fillStyle = beam
    liveCtx.beginPath()
    liveCtx.moveTo(26, -58)
    liveCtx.lineTo(210, -34)
    liveCtx.lineTo(180, 8)
    liveCtx.lineTo(48, 4)
    liveCtx.closePath()
    liveCtx.fill()
    // a weaker one to the back, to check the corduroy
    liveCtx.globalAlpha = 0.5
    liveCtx.drawImage(sprites.lamp, -150, -10, 130, 22)
    liveCtx.restore()

    const beacon = 0.5 + 0.5 * Math.sin(time * 6.5)
    drawGroomer(liveCtx, { roll: Math.abs(x) * 1.4 * (dir > 0 ? 1 : -1), beacon })

    liveCtx.globalCompositeOperation = 'screen'
    liveCtx.drawImage(sprites.lamp, 12, -70, 26, 26)
    liveCtx.drawImage(sprites.lamp, 27, -33, 22, 22)
    liveCtx.globalAlpha = beacon ** 3
    liveCtx.drawImage(sprites.warm, -15, -79, 40, 40)
    // powder behind the tiller
    liveCtx.globalCompositeOperation = 'source-over'
    for (let i = 0; i < 7; i++) {
      const t = (time * 0.9 + i / 7) % 1
      liveCtx.globalAlpha = 0.5 * (1 - t)
      liveCtx.fillStyle = '#eef5fc'
      liveCtx.beginPath()
      liveCtx.arc(-62 - t * 22, 1 - Math.sin(t * Math.PI) * (4 + (i % 3) * 3), 1.4 + t * 2.4, 0, 7)
      liveCtx.fill()
    }
    liveCtx.restore()
  }

  /* --- Loop --------------------------------------------------------------- */

  function draw(dt = 0) {
    liveCtx.setTransform(1, 0, 0, 1, 0, 0)
    liveCtx.clearRect(0, 0, live.width, live.height)
    world(liveCtx)
    drawLights(dt)
    drawShift()
    liveCtx.globalAlpha = 1
    drawFlakes(dt)
  }

  function tick(now) {
    frame = requestAnimationFrame(tick)
    const dt = clamp((now - last) / 1000, 0, 0.05)
    last = now
    time += dt
    drive(dt)
    draw(dt)
  }

  function play() {
    if (frame || !view) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  function pause() {
    cancelAnimationFrame(frame)
    frame = 0
  }

  return { resize, play, pause }
}
