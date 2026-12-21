// Draws the state of the simulation. Order: snow, relief, shadows, tracks, everything standing
// sorted by depth, spray, lights, snowfall, felt-pen notes. Only what is on screen is touched.

import { spriteName } from './art.js'
import { createAtlas, createGlow, TILE } from './atlas.js'
import { RAMPS } from './constants.js'
import { firstBelow, laneX } from './course.js'
import { drawCrash, drawSkier, SKIER_COLOURS } from './figure.js'
import { css, lightAt, LIGHT_STEPS, lit, mix } from './light.js'
import { MODE } from './sim.js'

const TRACK = 260
const SPRAY = 280
const FLAKES = 90
const STRIP = 40
const NOTES = 12
const TAU = Math.PI * 2

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const ease = (rate, dt) => 1 - Math.exp(-rate * dt)

/** `calm`: reduced motion – no shake, no zoom, no particles, no snowfall. */
export function createRenderer(canvas, { calm = false } = {}) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const glow = createGlow()

  let W = 0
  let H = 0
  let dpr = 1
  let S = 1 // CSS pixels per world unit
  let target = 880 // world units that should be visible from top to bottom
  let atlas = null
  let lightStep = -9
  let relit = 0 // parts of the atlas that already have the current light
  let light = lightAt(0)
  let paint = {}
  let pinned = null // attract mode keeps its light

  const cam = { x: 0, y: 0, anchor: 0.3, zoom: 1, shake: 0, ready: false }
  const view = { left: 0, right: 0, top: 0, bottom: 0 }

  // Ski tracks: ring buffer of points
  const track = {
    lx: new Float32Array(TRACK),
    ly: new Float32Array(TRACK),
    rx: new Float32Array(TRACK),
    ry: new Float32Array(TRACK),
    skid: new Float32Array(TRACK),
    pen: new Uint8Array(TRACK),
    head: 0,
    count: 0,
    lastX: 0,
    lastY: 0,
  }

  const spray = {
    x: new Float32Array(SPRAY),
    y: new Float32Array(SPRAY),
    z: new Float32Array(SPRAY),
    vx: new Float32Array(SPRAY),
    vy: new Float32Array(SPRAY),
    vz: new Float32Array(SPRAY),
    life: new Float32Array(SPRAY),
    size: new Float32Array(SPRAY),
    next: 0,
    debt: 0,
  }

  const flakes = new Float32Array(FLAKES * 3)
  for (let i = 0; i < FLAKES; i++) {
    flakes[i * 3] = (i * 0.6180339) % 1
    flakes[i * 3 + 1] = (i * 0.7548776) % 1
    flakes[i * 3 + 2] = 0.5 + ((i * 0.5698402) % 1)
  }

  const notes = Array.from({ length: NOTES }, () => ({
    text: '',
    x: 0,
    y: 0,
    t: 9,
    size: 0,
    ttl: 1,
  }))
  let nextNote = 0

  const pose = { heading: 0, turn: 0, tuck: 0, brake: false, air: 0, spin: 0, beanie: false }
  let tuckPose = 0
  let turnPose = 0
  let clock = 0

  function resize(width, height, pixelRatio, visible) {
    W = Math.max(1, width)
    H = Math.max(1, height)
    dpr = pixelRatio
    target = visible
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    S = clamp(H / target, 0.56, 1.35)
    const wanted = S * dpr
    if (!atlas || Math.abs(atlas.scale / wanted - 1) > 0.04) {
      atlas = createAtlas(wanted)
      lightStep = -9
    }
  }

  function setLight(progress) {
    const step = Math.round((pinned ?? progress) * LIGHT_STEPS)
    if (step === lightStep) {
      if (relit < 3) atlas.relight(light, relit++)
      return
    }
    // One step further down the sprites follow over the next frames, after a jump all at once
    const gently = step === lightStep + 1
    lightStep = step
    light = lightAt(step / LIGHT_STEPS)
    relit = 0
    if (!gently) while (relit < 3) atlas.relight(light, relit++)
    paint = {
      snow: css(light.snow),
      piste: css(light.piste),
      relief: css(light.relief),
      shadow: css(light.shadow),
      track: css(light.track),
      contour: css(light.contour),
      groomed: css(mix(light.piste, light.shadow, 0.55)),
      spray: css(light.piste.map((v) => v + (255 - v) * 0.45)),
      road: lit('#cdd3e4', light),
      rut: lit('#9aa5c4', light),
      red: lit('#e1231a', light, 0.3),
      blue: lit('#0a5fc8', light, 0.3),
      skier: {},
      skierShadow: {},
    }
    for (const key in SKIER_COLOURS) {
      paint.skier[key] = lit(SKIER_COLOURS[key], light, 0.35 + 0.45 * light.lamps)
      paint.skierShadow[key] = paint.shadow
    }
  }

  function reset(state, { light: fixed = null } = {}) {
    pinned = fixed
    track.count = 0
    track.head = 0
    track.lastX = state.x
    track.lastY = state.y
    spray.life.fill(0)
    for (const note of notes) note.t = 9
    cam.ready = false
    cam.shake = 0
    tuckPose = 0
    turnPose = 0
  }

  /* --- What the events look like ------------------------------------------- */

  function note(text, x, y, size = 25, ttl = 1.15) {
    const slot = notes[nextNote]
    nextNote = (nextNote + 1) % NOTES
    slot.text = text
    slot.x = x
    slot.y = y
    slot.size = size
    slot.ttl = ttl
    slot.t = 0
  }

  function throwSnow(x, y, z, vx, vy, vz, life, size) {
    const i = spray.next
    spray.next = (i + 1) % SPRAY
    spray.x[i] = x
    spray.y[i] = y
    spray.z[i] = z
    spray.vx[i] = vx
    spray.vy[i] = vy
    spray.vz[i] = vz
    spray.life[i] = life
    spray.size[i] = size
  }

  function burst(x, y, amount, force, z = 2) {
    if (calm) return
    for (let i = 0; i < amount; i++) {
      const a = Math.random() * TAU
      const f = force * (0.25 + Math.random() * 0.75)
      throwSnow(
        x + Math.cos(a) * 8,
        y + Math.sin(a) * 5,
        z,
        Math.cos(a) * f,
        Math.sin(a) * f * 0.6,
        60 + Math.random() * force * 0.8,
        0.5 + Math.random() * 0.5,
        2 + Math.random() * 4,
      )
    }
  }

  const shake = (amount) => {
    if (!calm) cam.shake = Math.max(cam.shake, amount)
  }

  /* --- Per frame ------------------------------------------------------------ */

  function follow(state, x, y, dt) {
    const { course } = state
    const speed = state.mode === MODE.READY ? 0 : state.speed
    const finished = state.mode === MODE.FINISH
    const seen = W / S
    // Phones follow the skier, wide screens stay with the piste
    const wide = clamp((seen - 520) / 900, 0, 0.8)
    const drift = Math.sin(state.course0) * speed * 0.22
    let goal = (x + drift) * (1 - wide) + course.centre(y + 160) * wide
    let anchor = 0.35 - 0.09 * clamp(speed / 560, 0, 1)
    if (finished) {
      goal = goal * 0.45 + (course.centre(y) + 60) * 0.55
      anchor = 0.17
    }
    const zoom = calm || finished ? 1 : 1 - 0.07 * clamp((speed - 380) / 260, 0, 1)
    if (!cam.ready) {
      cam.ready = true
      cam.x = goal
      cam.anchor = anchor
      cam.zoom = zoom
    }
    cam.x += (goal - cam.x) * ease(finished ? 1.6 : 4.2, dt)
    cam.anchor += (anchor - cam.anchor) * ease(finished ? 1.5 : 2.2, dt)
    cam.zoom += (zoom - cam.zoom) * ease(1.6, dt)
    const scale = S * cam.zoom
    cam.y = y - (H * cam.anchor) / scale
    let sx = 0
    let sy = 0
    if (cam.shake > 0.1) {
      cam.shake *= Math.exp(-7 * dt)
      sx = Math.sin(clock * 71) * cam.shake
      sy = Math.cos(clock * 53) * cam.shake * 0.7
    }
    view.scale = scale
    view.k = scale * dpr
    view.ox = (W / 2 - (cam.x + sx) * scale) * dpr
    view.oy = -(cam.y + sy) * scale * dpr
    view.left = cam.x - W / 2 / scale - 12
    view.right = cam.x + W / 2 / scale + 12
    view.top = cam.y - 8
    view.bottom = cam.y + H / scale + 8
  }

  const world = () => ctx.setTransform(view.k, 0, 0, view.k, view.ox, view.oy)
  const at = (x, y, flip = 1) =>
    ctx.setTransform(view.k * flip, 0, 0, view.k, view.ox + x * view.k, view.oy + y * view.k)

  function drawSnow(course) {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = paint.snow
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    // the piste
    world()
    const from = Math.floor(view.top / STRIP) * STRIP
    const to = view.bottom + STRIP
    ctx.beginPath()
    for (let y = from; y <= to; y += STRIP) ctx.lineTo(course.centre(y) - course.width(y), y)
    for (let y = from + Math.ceil((to - from) / STRIP) * STRIP; y >= from; y -= STRIP) {
      ctx.lineTo(course.centre(y) + course.width(y), y)
    }
    ctx.closePath()
    ctx.fillStyle = paint.piste
    ctx.fill()
    ctx.strokeStyle = paint.relief
    ctx.lineWidth = 5
    ctx.lineJoin = 'round'
    ctx.stroke()

    // grooves follow the piste: every strip is sheared to meet the next one
    const { scale } = atlas
    const image = atlas.groove
    for (let y = from; y < to; y += STRIP) {
      const stage = course.stageAt(y)
      const fade = clamp((y - stage.start) / 300, 0, 1)
      const groomed = GROOMED[stage.id]
      const before = GROOMED[course.stageAt(Math.max(0, stage.start - 1)).id]
      const alpha =
        (before + (groomed - before) * fade) * clamp((course.finishY + 420 - y) / 300, 0, 1)
      if (alpha <= 0.02) continue
      const c = course.centre(y)
      const shear = (course.centre(y + STRIP) - c) / STRIP
      const half = Math.min(course.width(y + STRIP / 2) - 7, TILE.half)
      const row = ((y % TILE.height) + TILE.height) % TILE.height
      ctx.globalAlpha = alpha
      ctx.setTransform(
        view.k,
        0,
        shear * view.k,
        view.k,
        view.ox + c * view.k,
        view.oy + y * view.k,
      )
      ctx.drawImage(
        image,
        (TILE.half - half) * scale,
        row * scale,
        half * 2 * scale,
        STRIP * scale,
        -half,
        0,
        half * 2,
        STRIP,
      )
    }
    ctx.globalAlpha = 1
  }

  function drawRelief(state) {
    const { decals, centre, width, stages, finishY, altitudeAt } = state.course
    const { frames, relief } = atlas
    world()
    for (let i = firstBelow(decals, view.top - 60); i < decals.length; i++) {
      const d = decals[i]
      if (d.y > view.bottom + 60) break
      if (d.kind === 'road') continue
      const f = frames[d.kind]
      const w = f.w * d.scale
      const h = f.h * d.scale
      if (d.x + w < view.left || d.x - w > view.right) continue
      // drifts lie beside the piste (and all over the ungroomed last slope)
      if (d.kind === 'drift' && Math.abs(d.x - centre(d.y)) < width(d.y) + w * 0.4) {
        if (d.y < stages[3].start) continue
      }
      ctx.drawImage(relief, f.sx, f.sy, f.sw, f.sh, d.x - w / 2, d.y - h / 2, w, h)
    }

    // contour lines every 50 m, like on the piste map
    const perMetre = finishY / 1805
    ctx.strokeStyle = paint.contour
    ctx.fillStyle = paint.contour
    ctx.lineWidth = 1.3
    const topAltitude = Math.floor(altitudeAt(view.top - 60) / 50) * 50
    for (let m = topAltitude; m > 450; m -= 50) {
      const y = (2255 - m) * perMetre
      if (y > view.bottom + 60) break
      const major = m % 250 === 0
      ctx.globalAlpha = major ? 0.95 : 0.55
      ctx.lineWidth = major ? 2.2 : 1.2
      ctx.beginPath()
      const start = Math.floor(view.left / 60) * 60
      for (let x = start; x < view.right + 60; x += 60) {
        ctx.lineTo(x, y + 26 * Math.sin(x / 210 + m) + 14 * Math.sin(x / 83 + m * 2))
      }
      ctx.stroke()
      const lx = centre(y) - width(y) + 46
      if (lx > view.left + 10 || major) {
        const tx = Math.max(lx, view.left + 44)
        const ty = y + 26 * Math.sin(tx / 210 + m) + 14 * Math.sin(tx / 83 + m * 2)
        ctx.globalAlpha = 1
        ctx.font = LABEL_FONT
        ctx.textAlign = 'center'
        ctx.lineWidth = 6
        ctx.strokeStyle = paint.piste
        ctx.strokeText(LABELS[m] ?? (LABELS[m] = String(m)), tx, ty + 5)
        ctx.fillText(LABELS[m], tx, ty + 5)
        ctx.strokeStyle = paint.contour
      }
    }
    ctx.globalAlpha = 1

    for (const d of decals) {
      if (d.kind !== 'road' || d.y < view.top - 100 || d.y > view.bottom + 100) continue
      const w = view.right - view.left
      ctx.fillStyle = paint.relief
      ctx.fillRect(view.left, d.y - 42, w, 84)
      ctx.fillStyle = paint.road
      ctx.fillRect(view.left, d.y - 34, w, 66)
      ctx.fillStyle = paint.rut
      for (const dy of [-19, -8, 11, 21]) ctx.fillRect(view.left, d.y + dy, w, 4.5)
    }
  }

  function drawSwaths(state) {
    for (const m of state.course.movers) {
      if (m.kind !== 'groomer' || m.y < view.top || m.y0 - 1100 > view.bottom) continue
      const from = Math.max(view.top, m.y0 - 1000)
      const to = Math.min(view.bottom, m.y - 10)
      for (let y = Math.floor(from / STRIP) * STRIP; y < to; y += STRIP) {
        const x = laneX(state.course, m, y)
        const shear = (laneX(state.course, m, y + STRIP) - x) / STRIP
        const h = Math.min(STRIP, to - y)
        ctx.setTransform(
          view.k,
          0,
          shear * view.k,
          view.k,
          view.ox + x * view.k,
          view.oy + y * view.k,
        )
        ctx.fillStyle = paint.piste
        ctx.fillRect(-47, 0, 94, h + 0.5)
        ctx.fillStyle = paint.groomed
        for (let i = -44; i < 46; i += 7) ctx.fillRect(i, 0, 2.6, h)
      }
    }
    world()
  }

  function drawGateLines(state) {
    const { objects } = state.course
    ctx.lineWidth = 3.4
    for (let i = firstBelow(objects, view.top - 10); i < objects.length; i++) {
      const o = objects[i]
      if (o.y > view.bottom + 10) break
      if (o.kind !== 'gate' || o.side > 0) continue
      const { gate } = o
      ctx.strokeStyle = gate.colour === 'red' ? paint.red : paint.blue
      ctx.globalAlpha = gate.hit ? 0.9 : 0.42
      ctx.setLineDash(gate.hit ? SOLID : DASHED)
      ctx.beginPath()
      ctx.moveTo(gate.x - gate.half + 7, gate.y)
      ctx.lineTo(gate.x + gate.half - 7, gate.y)
      ctx.stroke()
    }
    ctx.setLineDash(SOLID)
    ctx.globalAlpha = 1
  }

  /** Lays a drawing flat on the snow, away from the light. */
  function shadowAt(name, x, y, flip = 1, scale = 1) {
    const f = atlas.frames[name]
    const k = view.k * scale
    const [dx, dy] = light.sun
    ctx.setTransform(k * flip, 0, -dx * k, -dy * k, view.ox + x * view.k, view.oy + y * view.k)
    ctx.drawImage(atlas.shadow, f.sx, f.sy, f.sw, f.sh, f.l, f.t, f.w, f.h)
  }

  function drawShadows(state) {
    const { objects, movers } = state.course
    const reach = 130 * Math.abs(light.sun[0]) + 80
    const right = light.sun[0] > 0
    const left = view.left - (right ? reach : 60)
    const end = view.right + (right ? 60 : reach)
    for (let i = firstBelow(objects, view.top - 150); i < objects.length; i++) {
      const o = objects[i]
      if (o.y > view.bottom + 20) break
      if (o.gone || o.x < left || o.x > end) continue
      const { name } = look(o)
      if (o.kind === 'gate' && o.side < 0) shadowAt(name, o.x, o.y, -1)
      else if (o.kind === 'ramp') continue
      else shadowAt(name, o.x, o.y, o.kind === 'bare' && o.flip ? -1 : 1, o.scale)
    }
    for (const m of movers) {
      if (m.done && m !== state.lift && m.y < view.top) continue
      if (m.y < view.top - 100 || m.y > view.bottom + 40 || m.x < left || m.x > end) continue
      if (m.startT >= 0) shadowAt(moverSprite(state, m), m.x, m.y)
    }
  }

  function drawTracks() {
    if (track.count < 2) return
    world()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    // skidding leaves a brushed patch between the skis
    ctx.fillStyle = paint.track
    ctx.beginPath()
    const start = (track.head - track.count + TRACK) % TRACK
    let previous = start
    for (let n = 1; n < track.count; n++) {
      const i = (start + n) % TRACK
      if (track.pen[i] && track.pen[previous] && track.skid[i] > 0.14) {
        ctx.moveTo(track.lx[previous], track.ly[previous])
        ctx.lineTo(track.lx[i], track.ly[i])
        ctx.lineTo(track.rx[i], track.ry[i])
        ctx.lineTo(track.rx[previous], track.ry[previous])
        ctx.closePath()
      }
      previous = i
    }
    ctx.globalAlpha = 0.42
    ctx.fill()
    ctx.globalAlpha = 1
    // raised edge first, groove on top
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? paint.track : paint.spray
      ctx.lineWidth = pass ? 4 : 6.4
      ctx.beginPath()
      for (let side = 0; side < 2; side++) {
        const xs = side ? track.rx : track.lx
        const ys = side ? track.ry : track.ly
        let down = false
        for (let n = 0; n < track.count; n++) {
          const i = (start + n) % TRACK
          if (!track.pen[i]) {
            down = false
            continue
          }
          if (down) ctx.lineTo(xs[i], ys[i])
          else ctx.moveTo(xs[i], ys[i])
          down = true
        }
      }
      ctx.stroke()
    }
  }

  function leaveTrack(state, x, y, z) {
    const skiing = state.mode === MODE.SKI || state.mode === MODE.FINISH
    if (Math.hypot(x - track.lastX, y - track.lastY) < 6 || state.speed < 4) return
    track.lastX = x
    track.lastY = y
    const i = track.head
    const cos = Math.cos(state.heading) * (state.brake ? 9 : 6.5)
    const sin = Math.sin(state.heading) * (state.brake ? 9 : 6.5)
    track.lx[i] = x - cos
    track.ly[i] = y + sin
    track.rx[i] = x + cos
    track.ry[i] = y - sin
    track.skid[i] = state.brake ? 0.6 : state.skid
    track.pen[i] = skiing && z <= 0.5 ? 1 : 0
    track.head = (i + 1) % TRACK
    track.count = Math.min(TRACK, track.count + 1)
  }

  function look(o) {
    if (!o.name) o.name = spriteName(o)
    return o
  }

  function moverSprite(state, m) {
    if (m.kind === 'groomer') return 'groomer'
    if (m === state.lift && state.liftTime > 0.22) return 'carfront'
    if (m.done) return 'carfront'
    return m.vx > 0 ? 'carright' : 'carleft'
  }

  function sprite(name, x, y, scale = 1, flip = 1) {
    const f = atlas.frames[name]
    at(x, y, flip)
    ctx.drawImage(
      atlas.colour,
      f.sx,
      f.sy,
      f.sw,
      f.sh,
      f.l * scale,
      f.t * scale,
      f.w * scale,
      f.h * scale,
    )
  }

  function tilted(name, o, angle, flip) {
    const f = atlas.frames[name]
    const k = view.k
    const cos = Math.cos(angle) * k
    const sin = Math.sin(angle) * k
    ctx.setTransform(cos * flip, sin * flip, -sin, cos, view.ox + o.x * k, view.oy + o.y * k)
    ctx.drawImage(atlas.colour, f.sx, f.sy, f.sw, f.sh, f.l, f.t, f.w, f.h)
  }

  /**
   * On the page the slope appears from behind the crest and runs out into the legend below it: what
   * would stick out of the picture (`tall` world units high) is not here yet or already gone.
   */
  const presence = (y, tall) =>
    pinned === null ? 1 : clamp(Math.min(y - view.top - tall, view.bottom - y) / 90, 0, 1)

  function drawHaze() {
    if (pinned === null) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const h = 150 * view.scale
    for (const edge of [0, H]) {
      const inside = Math.abs(edge - h)
      const haze = ctx.createLinearGradient(0, edge, 0, inside)
      haze.addColorStop(0, paint.snow)
      haze.addColorStop(0.25, paint.snow)
      haze.addColorStop(1, css(light.snow, 0))
      ctx.fillStyle = haze
      ctx.fillRect(0, Math.min(edge, inside), W, h)
    }
  }

  function drawObject(state, o) {
    const { name } = look(o)
    const { frames } = atlas
    const f = frames[name]
    if (o.x + f.w < view.left || o.x - f.w > view.right) return
    const here = presence(o.y, 14 - f.t * o.scale)
    if (here < 1) {
      if (here <= 0) return
      ctx.globalAlpha = here
      sprite(name, o.x, o.y, o.scale, o.kind === 'gate' && o.side < 0 ? -1 : 1)
      ctx.globalAlpha = 1
      return
    }
    switch (o.kind) {
      case 'gate':
      case 'pole': {
        const flip = o.kind === 'gate' && o.side < 0 ? -1 : 1
        if (!o.hit) return sprite(name, o.x, o.y, 1, flip)
        const t = state.clock - o.hitAt
        return tilted(name, o, o.hit * 1.35 * Math.exp(-2.6 * t) * Math.cos(t * 13), flip)
      }
      case 'gnome':
        if (!o.hit) return sprite(name, o.x, o.y)
        return tilted(name, o, o.hit * 1.45 * ease(9, state.clock - o.hitAt), 1)
      case 'can':
      case 'beer':
      case 'beanie': {
        const bob = calm ? 0 : Math.sin(clock * 4.2 + o.y * 0.013) * 2.4
        return sprite(name, o.x, o.y - 2 + bob)
      }
      case 'camp':
        sprite(name, o.x, o.y)
        return drawFire(o.x, o.y)
      case 'cannon':
        sprite(name, o.x, o.y)
        return drawPlume(o.x, o.y)
      default:
        sprite(name, o.x, o.y, o.scale, o.kind === 'bare' && o.flip ? -1 : 1)
    }
  }

  function drawFire(x, y) {
    at(x, y)
    const t = calm ? 0.4 : clock
    for (let i = 0; i < 3; i++) {
      const sway = Math.sin(t * (7 + i) + i * 2) * 3
      const tall = (34 - i * 9) * (1 + 0.14 * Math.sin(t * (11 + i * 3)))
      const wide = 13 - i * 3.6
      ctx.fillStyle = FLAMES[i]
      ctx.beginPath()
      ctx.moveTo(0, -tall - 2)
      ctx.quadraticCurveTo(wide + sway, -tall * 0.45, wide, -5)
      ctx.quadraticCurveTo(0, 5, -wide, -5)
      ctx.quadraticCurveTo(-wide + sway, -tall * 0.5, 0, -tall - 2)
      ctx.fill()
    }
  }

  function drawPlume(x, y) {
    if (calm) return
    at(x, y)
    ctx.fillStyle = paint.spray
    for (let i = 0; i < 12; i++) {
      const t = (clock * 0.75 + i / 12) % 1
      ctx.globalAlpha = 0.75 * (1 - t)
      ctx.beginPath()
      ctx.arc(20 + t * 74, -36 + t * 34 + Math.sin(i * 5 + clock * 3) * 7 * t, 3 + t * 9, 0, TAU)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  function skierPose(state, heading, z, dt) {
    const tuck = state.tuck ? 1 : 0
    tuckPose += (tuck - tuckPose) * ease(9, dt)
    turnPose += (clamp(state.turn / 3.4, -1, 1) - turnPose) * ease(12, dt)
    pose.heading = heading
    pose.turn = z > 0 ? 0 : turnPose
    pose.tuck = z > 0 ? 0 : tuckPose
    pose.brake = state.brake
    pose.air = z > 14 ? 1 : 0
    pose.spin = state.spin
    pose.beanie = state.beanie
    return pose
  }

  /** On the ramp the snow comes up to meet the skis. */
  function rampLift(state, x, y) {
    const { objects } = state.course
    for (let i = state.next; i < objects.length && objects[i].y < y + 90; i++) {
      const o = objects[i]
      if (o.kind !== 'ramp' || o.used) continue
      const { half, length } = RAMPS[o.size]
      const t = (y - (o.y - length)) / length
      if (t > 0 && t <= 1 && Math.abs(x - o.x) < half) return t * LIPS[o.size]
    }
    return 0
  }

  function drawSkierShadow(state, x, y, z) {
    if (state.mode === MODE.LIFT) return
    const [dx, dy] = light.sun
    const k = view.k
    const reach = z * 0.55
    ctx.setTransform(
      k,
      0,
      -dx * k,
      -dy * k,
      view.ox + (x + reach * dx) * k,
      view.oy + (y + reach * dy) * k,
    )
    if (state.mode === MODE.CRASH) {
      ctx.fillStyle = paint.shadow
      ctx.beginPath()
      ctx.ellipse(0, -14, 14, 16, 0, 0, TAU)
      ctx.fill()
      return
    }
    pose.skis = false
    drawSkier(ctx, paint.skierShadow, pose)
    pose.skis = undefined
    if (z > 1) {
      // where you will land
      at(x, y)
      ctx.globalAlpha = 0.75
      ctx.fillStyle = paint.shadow
      ctx.beginPath()
      ctx.ellipse(0, 0, 20, 9, 0, 0, TAU)
      ctx.fill()
      ctx.globalAlpha = 1
    }
  }

  function drawSkierNow(state, x, y, z) {
    if (state.mode === MODE.LIFT) return
    at(x, y - z)
    if (state.mode === MODE.CRASH) {
      drawCrash(ctx, paint.skier, state.crashTime, state.course0, calm)
      return
    }
    // fresh out of a crash nothing can happen to you
    if (state.safe > 0 && !calm && Math.floor(state.safe * 9) % 2) ctx.globalAlpha = 0.45
    else if (state.safe > 0) ctx.globalAlpha = 0.8
    drawSkier(ctx, paint.skier, pose)
    ctx.globalAlpha = 1
  }

  function moveSpray(state, x, y, z, dt) {
    if (calm) return
    const carving = (state.mode === MODE.SKI || state.mode === MODE.FINISH) && z <= 0
    if (carving) {
      const powder = state.offPiste ? 0.35 : 0
      const amount = (state.skid > 0.1 ? state.skid : 0) + powder + (state.brake ? 0.5 : 0)
      spray.debt += amount * state.speed * 0.5 * dt
      const outward = -Math.sign(state.turn || state.heading) || 1
      const cos = Math.cos(state.heading)
      const sin = Math.sin(state.heading)
      const stop = state.mode === MODE.FINISH
      while (spray.debt > 1) {
        spray.debt--
        const along = -14 + Math.random() * 36
        const f = state.speed * (0.18 + Math.random() * 0.3)
        const out = stop ? -Math.sign(state.heading) : outward
        throwSnow(
          x + sin * along + cos * out * 7,
          y + cos * along - sin * out * 7,
          2,
          Math.sin(state.course0) * state.speed * 0.35 + cos * out * f,
          Math.cos(state.course0) * state.speed * 0.35 - sin * out * f,
          40 + Math.random() * (80 + state.speed * 0.18),
          0.35 + Math.random() * 0.4,
          1 + Math.random() ** 2 * 4,
        )
      }
    }
    for (let i = 0; i < SPRAY; i++) {
      if (spray.life[i] <= 0) continue
      spray.life[i] -= dt
      spray.vz[i] -= 420 * dt
      spray.x[i] += spray.vx[i] * dt
      spray.y[i] += spray.vy[i] * dt
      spray.z[i] = Math.max(0, spray.z[i] + spray.vz[i] * dt)
      spray.vx[i] *= 1 - 2.2 * dt
      spray.vy[i] *= 1 - 2.2 * dt
    }
  }

  function drawSpray() {
    if (calm) return
    world()
    for (let pass = 0; pass < 2; pass++) {
      ctx.fillStyle = pass ? paint.spray : paint.shadow
      ctx.beginPath()
      for (let i = 0; i < SPRAY; i++) {
        const life = spray.life[i]
        if (life <= 0) continue
        const r = spray.size[i] * Math.min(1, life * 4)
        const px = spray.x[i] + (pass ? 0 : 1.3)
        const py = spray.y[i] - spray.z[i] + (pass ? 0 : 1.5)
        ctx.moveTo(px + r, py)
        ctx.arc(px, py, r, 0, TAU)
      }
      ctx.fill()
    }
  }

  function halo(image, x, y, w, h, alpha) {
    ctx.globalAlpha = alpha
    ctx.drawImage(image, x - w / 2, y, w, h)
  }

  /** Headlights and the skier's headlamp lie on the snow, below everything that stands on it. */
  function drawBeams(state, x, y, z) {
    const on = light.lamps
    if (on < 0.04) return
    world()
    ctx.globalCompositeOperation = 'lighter'
    for (const m of state.course.movers) {
      if (m.startT < 0 || m.y < view.top - 280 || m.y > view.bottom + 60) continue
      if (m.kind === 'groomer' || moverSprite(state, m) === 'carfront') {
        const dy = m.kind === 'groomer' ? 4 : -10
        for (const dx of m.kind === 'groomer' ? BEAMS_WIDE : BEAMS) {
          halo(glow.beam, m.x + dx, m.y + dy, 210, 240, 0.5 * on)
        }
      } else {
        const s = Math.sign(m.vx)
        ctx.save()
        ctx.translate(m.x + s * 58, m.y - 8)
        ctx.rotate(-s * 1.44)
        halo(glow.beam, 0, 0, 170, 280, 0.6 * on)
        ctx.restore()
      }
    }
    // Everybody gets a headlamp, the club thinks of everything
    if (state.mode !== MODE.LIFT && state.mode !== MODE.CRASH) {
      ctx.save()
      ctx.translate(x, y - 6)
      ctx.rotate(-state.heading * 0.9)
      halo(glow.beam, 0, 0, 290 + z, 330 + z, 0.46 * on)
      ctx.restore()
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  function drawHalos(state) {
    const on = light.lamps
    if (on < 0.04) return
    world()
    const flicker = calm ? 1 : 1 + 0.05 * Math.sin(clock * 17) + 0.04 * Math.sin(clock * 29)
    const { objects, movers } = state.course
    for (let i = firstBelow(objects, view.top - 40); i < objects.length; i++) {
      const o = objects[i]
      if (o.y > view.bottom + 220) break
      if (o.x < view.left - 200 || o.x > view.right + 200) continue
      if (o.kind === 'lamp') {
        const s = o.flip ? -1 : 1
        halo(glow.round, o.x + s * 19, o.y - 126, 62, 62, on)
        halo(glow.round, o.x + s * 34, o.y - 48, 230, 100, 0.5 * on)
      } else if (o.kind === 'camp') {
        halo(glow.round, o.x, o.y - 110 * flicker, 250 * flicker, 190 * flicker, 0.6 * on)
      } else if (o.kind === 'house' || o.kind === 'hut') {
        halo(glow.round, o.x - 6, o.y - 74, 170, 110, 0.34 * on)
      } else if (o.kind === 'barn') {
        halo(glow.round, o.x + 40, o.y - 54, 150, 100, 0.5 * on)
      } else if (o.kind === 'church' || o.kind === 'chapel') {
        halo(glow.round, o.x + (o.kind === 'church' ? 84 : 0), o.y - 100, 230, 140, 0.38 * on)
      }
    }
    for (const m of movers) {
      if (m.startT < 0 || m.y < view.top - 60 || m.y > view.bottom + 60) continue
      if (m.kind === 'groomer') {
        for (const dx of BEAMS_WIDE) halo(glow.round, m.x + dx, m.y - 26, 36, 36, on)
        halo(
          glow.round,
          m.x,
          m.y - 100,
          54,
          54,
          on * (Math.sin(clock * 7) > 0 || calm ? 0.9 : 0.25),
        )
      } else if (moverSprite(state, m) === 'carfront') {
        for (const dx of BEAMS) halo(glow.round, m.x + dx, m.y - 38, 40, 40, on)
      } else {
        halo(glow.round, m.x + Math.sign(m.vx) * 59, m.y - 36, 40, 40, on)
      }
    }
    ctx.globalAlpha = 1
  }

  function drawFlakes(progress) {
    if (calm) return
    const amount = clamp((progress - 0.5) * 3.2, 0, 1)
    if (amount <= 0) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = '#fff'
    ctx.globalAlpha = 0.85
    ctx.beginPath()
    const count = Math.floor(FLAKES * amount * clamp((W * H) / 700000, 0.6, 1))
    for (let i = 0; i < count; i++) {
      const depth = flakes[i * 3 + 2]
      const fx = flakes[i * 3] * (W + 40) + Math.sin(clock * 0.9 + i) * 14 - cam.x * depth * 0.5
      const fy = flakes[i * 3 + 1] * (H + 40) + clock * 46 * depth - cam.y * depth * 0.55
      const px = (((fx % (W + 40)) + W + 40) % (W + 40)) - 20
      const py = (((fy % (H + 40)) + H + 40) % (H + 40)) - 20
      const r = depth * 1.9
      ctx.moveTo(px + r, py)
      ctx.arc(px, py, r, 0, TAU)
    }
    ctx.fill()
    ctx.globalAlpha = 1
  }

  function drawNotes(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    for (const n of notes) {
      if (n.t >= n.ttl) continue
      n.t += dt
      const t = n.t / n.ttl
      const sx = (n.x - cam.x) * view.scale + W / 2
      const sy = (n.y - cam.y) * view.scale - 24 * (1 - (1 - t) ** 3)
      const pop = calm ? 1 : 1 + 0.35 * Math.max(0, 1 - n.t * 9)
      const size = n.size * pop * clamp(S * 1.15, 0.85, 1.15)
      ctx.font = `${Math.round(size)}px "Gochi Hand", cursive`
      ctx.globalAlpha = clamp((1 - t) * 4, 0, 1)
      const half = ctx.measureText(n.text).width / 2 + 10
      const cx = clamp(sx, half, Math.max(half, W - half))
      ctx.lineWidth = size * 0.26
      ctx.strokeStyle = '#fff'
      ctx.strokeText(n.text, cx, sy)
      ctx.fillStyle = '#0b1020'
      ctx.fillText(n.text, cx, sy)
    }
    ctx.globalAlpha = 1
  }

  /**
   * Draws one frame. `alpha` interpolates between the last two simulation steps: `before` holds
   * the position of the previous one.
   */
  function render(state, before, alpha, dt) {
    clock += dt
    const x = before.x + (state.x - before.x) * alpha
    const y = before.y + (state.y - before.y) * alpha
    const air = before.z + (state.z - before.z) * alpha
    const heading = before.heading + (state.heading - before.heading) * alpha
    const { course } = state
    const progress = clamp(y / course.finishY, 0, 1)

    setLight(progress)
    follow(state, x, y, dt)
    leaveTrack(state, x, y, air)
    moveSpray(state, x, y, air, dt)
    skierPose(state, heading, air, dt)
    const z = air > 0 ? air : rampLift(state, x, y)

    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    drawSnow(course)
    drawRelief(state)
    drawSwaths(state)
    drawShadows(state)
    drawSkierShadow(state, x, y, air)
    world()
    drawGateLines(state)
    drawTracks()
    drawBeams(state, x, y, z)
    drawHaze()

    // Everything that stands, back to front; skier and vehicles slot in by depth
    const { objects, movers } = course
    const flying = air > 40
    let skierDone = flying
    for (const m of movers) m.drawn = m.startT < 0 || m.y < view.top - 60 || m.y > view.bottom + 130
    for (let i = firstBelow(objects, view.top - 20); i < objects.length; i++) {
      const o = objects[i]
      if (o.y > view.bottom + 330) break
      // only the tall things reach up into the picture from down there
      if (o.y > view.bottom + 150 && o.kind !== 'church' && o.kind !== 'oak' && o.kind !== 'chapel')
        continue
      if (o.gone) continue
      for (const m of movers) {
        if (!m.drawn && m.y < o.y) drawMover(state, m)
      }
      if (!skierDone && y < o.y && o.kind !== 'ramp') {
        skierDone = true
        drawSkierNow(state, x, y, z)
      }
      drawObject(state, o)
    }
    for (const m of movers) if (!m.drawn) drawMover(state, m)
    if (!skierDone || flying) drawSkierNow(state, x, y, z)
    drawSpray()
    drawHalos(state)
    drawFlakes(pinned ?? progress)
    drawNotes(dt)
  }

  function drawMover(state, m) {
    m.drawn = true
    const jolt = calm ? 0 : Math.sin(clock * 24 + m.x) * 0.8
    sprite(moverSprite(state, m), m.x, m.y + jolt)
  }

  /** Lets tracks and spray grow without drawing (to start with a lived-in picture). */
  function observe(state, dt) {
    clock += dt
    leaveTrack(state, state.x, state.y, state.z)
    moveSpray(state, state.x, state.y, state.z, dt)
    skierPose(state, state.heading, state.z, dt)
  }

  return {
    resize,
    reset,
    render,
    observe,
    setCalm: (value) => (calm = value),
    note,
    burst,
    shake,
    /** World x of a point on the screen (CSS pixels from the left edge of the canvas). */
    toWorldX: (px) => (px - W / 2) / (view.scale || S) + cam.x,
    get size() {
      return { width: W, height: H, scale: S }
    },
  }
}

const GROOMED = { blue: 1, red: 1, black: 0.35, yellow: 0.12 }
const LIPS = { small: 17, medium: 23, big: 32 }
const FLAMES = ['#ff5a1f', '#ffa22e', '#ffe27a']
const BEAMS = [-30, 30]
const BEAMS_WIDE = [-22, 22]
const SOLID = []
const DASHED = [9, 8]
const LABELS = {}
const LABEL_FONT = '800 15px "Archivo Variable", Archivo, sans-serif'
