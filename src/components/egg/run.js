// The boot's downhill run: S-turns across the viewport, a jump off the edge of whatever happens to
// be there on the page, a somersault, landing, gone. Everything on one canvas, about four seconds.

import { BOOT_PATH } from '../brand/brand-paths.js'
import { flakeSprite } from '../snow/flake.js'

const DESCENT = 2.15 // seconds on the ground before the jump
const FLIGHT = 0.95
const RUNOUT = 0.5
const TRACK_LIFE = 1.5 // seconds until a piece of track has faded
const PIECE = 6

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const mix = (a, b, t) => a + (b - a) * t
const rand = (min, max) => min + Math.random() * (max - min)

/** Something on the page the boot can jump off: a wide enough upper edge in the right place. */
function findEdge(width, height) {
  const want = { x: width * 0.52, y: height * 0.62 }
  let best = null
  for (const el of document.querySelectorAll(
    'main :is(h2, h3, img, .btn, .led-board, article, li), footer :is(a, .station__board, blockquote)',
  )) {
    const box = el.getBoundingClientRect()
    if (box.width < 90 || box.height < 20) continue
    const x = Math.min(box.right, box.left + 420) - 4
    if (x < width * 0.36 || x > width * 0.7) continue
    if (box.top < height * 0.5 || box.top > height * 0.74) continue
    const distance = Math.hypot(x - want.x, (box.top - want.y) * 1.6)
    if (!best || distance < best.distance) best = { x, y: box.top, distance }
  }
  return best ?? want
}

/** Smooth curve through the points, as an evenly spaced polyline. */
function curve(points) {
  const raw = []
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [
      points[i - 1] ?? points[i],
      points[i],
      points[i + 1],
      points[i + 2] ?? points[i + 1],
    ]
    for (let k = 0; k < 40; k++) {
      const t = k / 40
      const f = (p0, p1, p2, p3) =>
        0.5 *
        (2 * p1 +
          (p2 - p0) * t +
          (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
          (3 * p1 - p0 - 3 * p2 + p3) * t * t * t)
      raw.push([f(a[0], b[0], c[0], d[0]), f(a[1], b[1], c[1], d[1])])
    }
  }
  raw.push(points.at(-1))
  const lengths = [0]
  for (let i = 1; i < raw.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]))
  }
  const total = lengths.at(-1)
  return (t) => {
    const at = clamp(t, 0, 1) * total
    let i = 1
    while (i < lengths.length - 1 && lengths[i] < at) i++
    const share = (at - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1)
    return [mix(raw[i - 1][0], raw[i][0], share), mix(raw[i - 1][1], raw[i][1], share)]
  }
}

/**
 * Starts the run on a viewport-filling canvas. Calls `done` after the last bit of track has faded.
 * Returns a function that ends it early.
 */
export function startRun(canvas, done) {
  const ctx = canvas.getContext('2d')
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)

  const size = clamp(Math.min(width * 0.27, height * 0.2), 74, 150) // of the boot, in px
  const flake = flakeSprite()
  const boot = new Path2D(BOOT_PATH)
  const shell = new Path2D(BOOT_PATH.slice(0, BOOT_PATH.search(/z/i) + 1)) // outer contour only

  const edge = findEdge(width, height)
  const land = {
    x: Math.min(edge.x + width * 0.27, width * 0.86),
    y: Math.min(edge.y + height * 0.17, height * 0.88),
  }
  const start = Math.min(130 + size * 1.1, edge.y * 0.62) // below the header and the message
  const down = (share) => mix(start, edge.y, share)
  const descent = curve([
    [-size, start],
    [width * 0.34, down(0.07)],
    [width * 0.86, down(0.27)],
    [width * 0.5, down(0.5)],
    [width * 0.13, down(0.72)],
    [Math.max(width * 0.16, edge.x - width * 0.3), edge.y - 4],
    [edge.x - size * 0.5, edge.y - 2],
    [edge.x, edge.y - size * 0.2], // the lip of the kicker points up
  ])
  const runout = curve([
    [land.x, land.y],
    [land.x + width * 0.12, land.y + height * 0.03],
    [width + size * 1.6, land.y + height * 0.02],
  ])
  // enough height for a somersault
  const rise = clamp(height * 0.2, 90, 190)

  const track = []
  let snow = []
  let frame = 0
  let last = performance.now()
  let time = 0
  let previous = null
  let heading = 0
  let landed = false
  let inAir = false

  function where(t) {
    if (t < DESCENT) {
      const k = t / DESCENT
      return { point: descent(k * (0.86 + 0.14 * k)), air: false }
    }
    if (t < DESCENT + FLIGHT) {
      const k = (t - DESCENT) / FLIGHT
      const from = [edge.x, edge.y - size * 0.2]
      return {
        point: [mix(from[0], land.x, k), mix(from[1], land.y, k) - rise * 4 * k * (1 - k)],
        air: true,
        turn: k,
      }
    }
    const k = (t - DESCENT - FLIGHT) / RUNOUT
    return { point: runout(k), air: false, over: k >= 1 }
  }

  function spray(x, y, vx, vy, count, spread) {
    for (let i = 0; i < count && snow.length < 420; i++) {
      snow.push({
        x: x + rand(-8, 8),
        y: y + rand(-4, 4),
        vx: vx * rand(0.3, 1.1) + rand(-spread, spread),
        vy: vy * rand(0.3, 1.1) - rand(30, 170),
        r: rand(1.6, 5) * (size / 110),
        life: rand(0.45, 0.95),
        age: 0,
      })
    }
  }

  function drawTrack() {
    ctx.lineCap = 'butt'
    // blue groove with a lit edge: reads on white as well as on dark sections
    for (const [colour, lineWidth, offset] of [
      ['rgba(88,126,182,', size * 0.095, 0],
      ['rgba(236,244,252,', size * 0.05, -size * 0.018],
    ]) {
      ctx.lineWidth = lineWidth
      // pieces of a few points with one opacity each, otherwise every joint shows
      for (let i = 0; i < track.length - 1; i += PIECE) {
        const alpha = clamp(1 - (time - track[i].time) / TRACK_LIFE, 0, 1) * 0.85
        if (alpha <= 0) continue
        ctx.strokeStyle = `${colour}${alpha})`
        ctx.beginPath()
        ctx.moveTo(track[i].x, track[i].y + offset)
        for (let k = i + 1; k <= Math.min(i + PIECE, track.length - 1); k++) {
          const { x, y, gap } = track[k]
          if (gap) ctx.moveTo(x, y + offset)
          else ctx.lineTo(x, y + offset)
        }
        ctx.stroke()
      }
    }
  }

  /** The kicker, shovelled together Chestehouz style just before it is needed. */
  function drawKicker() {
    const k =
      clamp((time - DESCENT * 0.45) / 0.35, 0, 1) *
      clamp((DESCENT + FLIGHT + 0.7 - time) / 0.5, 0, 1)
    if (k <= 0) return
    const w = size * 0.95
    const h = size * 0.27 * k
    ctx.globalAlpha = k
    ctx.beginPath()
    ctx.moveTo(edge.x - w, edge.y + 3)
    ctx.quadraticCurveTo(edge.x - w * 0.3, edge.y - h * 0.1, edge.x + 2, edge.y - h)
    ctx.quadraticCurveTo(edge.x + size * 0.07, edge.y - h * 0.4, edge.x + size * 0.12, edge.y + 3)
    ctx.closePath()
    const fill = ctx.createLinearGradient(0, edge.y - h, 0, edge.y + 3)
    fill.addColorStop(0, '#ffffff')
    fill.addColorStop(1, '#a4c1e4')
    ctx.fillStyle = fill
    ctx.fill()
    ctx.strokeStyle = 'rgba(88,126,182,0.6)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  function drawBoot(x, y, angle, facing) {
    const k = size / 173
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(facing, 1)
    ctx.rotate(angle)
    ctx.scale(k, k)
    // origin: middle of the sole
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    const ski = new Path2D('M-128 -4 H96 C124 -4 138 -12 150 -28')
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 22
    ctx.stroke(ski)
    ctx.strokeStyle = '#e1231a'
    ctx.lineWidth = 13
    ctx.stroke(ski)
    ctx.translate(-88, -190)
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 12
    ctx.stroke(shell)
    ctx.fillStyle = '#ffffff'
    ctx.fill(shell)
    ctx.fillStyle = '#0b1020'
    ctx.fill(boot)
    ctx.restore()
  }

  function tick(now) {
    frame = requestAnimationFrame(tick)
    const dt = clamp((now - last) / 1000, 0, 0.05)
    last = now
    time += dt
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, width, height)

    const { point, air, turn, over } = where(time)
    const [x, y] = point
    const vx = previous && dt ? (x - previous[0]) / dt : 900
    const vy = previous && dt ? (y - previous[1]) / dt : 100
    previous = [x, y]
    const direction = Math.atan2(vy, vx)
    let bend = direction - heading // how sharply it is turning right now
    if (bend > Math.PI) bend -= 2 * Math.PI
    if (bend < -Math.PI) bend += 2 * Math.PI
    heading = direction

    if (!over) {
      if (air) inAir = true
      else {
        track.push({ x, y, time, gap: inAir })
        inAir = false
      }
    }
    if (!air && !over && dt) {
      // snow flies to the outside of the turn, the harder the edge grips the more of it
      const grip = clamp(Math.abs(bend / dt) / 9, 0, 1)
      const out = direction - Math.sign(bend) * (Math.PI / 2)
      const speed = Math.hypot(vx, vy)
      spray(
        x,
        y,
        Math.cos(out) * speed * 0.42 * grip + vx * 0.12,
        Math.sin(out) * speed * 0.42 * grip,
        Math.round(1 + grip * 15),
        40 + grip * 60,
      )
    }
    if (!landed && time > DESCENT + FLIGHT) {
      landed = true
      spray(land.x, land.y, 320, -160, 70, 210)
    }

    drawTrack()
    drawKicker()
    if (air) {
      const ground = mix(edge.y, land.y, turn)
      ctx.fillStyle = `rgba(11,24,56,${0.28 - 0.16 * Math.sin(turn * Math.PI)})`
      ctx.beginPath()
      ctx.ellipse(x, ground + 6, size * 0.5, size * 0.07, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    if (!over) {
      const facing = Math.cos(direction) // turning is a flip through the edge, like a paper cut-out
      const width2d = Math.sign(facing || 1) * clamp(Math.abs(facing) * 1.6, 0.28, 1)
      const slope = clamp(Math.atan2(vy, Math.abs(vx)), -0.5, 0.6) * 0.75
      const eased = air ? turn * turn * (3 - 2 * turn) : 0
      const flip = air ? mix(slope - 0.25, 0.1, turn) - eased * Math.PI * 2 : slope
      if (air) {
        // turn around the middle of the boot, not around the sole
        const lift = size * 0.55
        const s = Math.sin(flip)
        const c = Math.cos(flip)
        drawBoot(x - s * lift, y - lift + c * lift, flip, 1)
      } else drawBoot(x, y, slope, width2d)
    }

    snow = snow.filter((p) => {
      p.age += dt
      p.vy += 620 * dt
      p.vx *= Math.exp(-1.6 * dt)
      p.x += p.vx * dt
      p.y += p.vy * dt
      const left = 1 - p.age / p.life
      if (left <= 0) return false
      ctx.globalAlpha = clamp(left * 1.8, 0, 1)
      ctx.drawImage(flake, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2)
      return true
    })
    ctx.globalAlpha = 1

    if (time > DESCENT + FLIGHT + RUNOUT + TRACK_LIFE) {
      stop()
      done()
    }
  }

  function stop() {
    cancelAnimationFrame(frame)
  }

  frame = requestAnimationFrame(tick)
  return stop
}
