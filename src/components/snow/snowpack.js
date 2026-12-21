// Page-wide snowfall that settles: a one-dimensional height field at the bottom of the viewport.
// Flakes land on it, steep places slide, a pointer or a hard scroll ploughs through and throws
// snow up again. Nothing here blocks the page: the canvas has pointer-events: none.

import { flakeSprite } from './flake.js'

const STEP = 4 // px per column of the height field
const MAX_SHARE = 0.17 // of the viewport height
const FILL_TIME = 75 // seconds of undisturbed snowfall until the snowpack is full
const REPOSE = STEP * 0.46 // steeper than this and it slides
const CANNON_TIME = 2.8 // seconds the first burst from the button lasts
const PLOUGH = 30 // half width of a pointer's furrow in px

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const rand = (min, max) => min + Math.random() * (max - min)

function fogSprite() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const c = canvas.getContext('2d')
  const g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
  g.addColorStop(0, 'rgba(236,244,252,0.55)')
  g.addColorStop(1, 'rgba(236,244,252,0)')
  c.fillStyle = g
  c.fillRect(0, 0, 96, 96)
  return canvas
}

/**
 * @param {HTMLCanvasElement} canvas fixed, covers the viewport
 * @param {{ x: number, y: number }} muzzle where the snow cannon stands (the button)
 */
export function createSnowpack(canvas, muzzle) {
  const ctx = canvas.getContext('2d')
  const sprite = flakeSprite()
  const fog = fogSprite()

  let width = 0
  let height = 0
  let level = new Float32Array(0) // snow depth per column
  let shape = new Float32Array(0) // 0…1, so the full snowpack is drifts and not a bar
  let flakes = []
  let loose = [] // thrown snow and what comes out of the cannon
  let glints = []
  let quota = 0 // px² of snow a landing flake brings
  let ceiling = 0 // current maximum depth
  let shelter = null // keeps the focused control free
  let shelterCheck = 0
  let frame = 0
  let last = 0
  let time = 0
  let melting = false
  let slow = 0
  let pointer = null
  let scrollY = window.scrollY
  const drift = [Math.random() * 6, Math.random() * 6, Math.random() * 6]

  /* --- Size --------------------------------------------------------------- */

  function resize() {
    const oldWidth = width
    const oldHeight = height
    width = canvas.clientWidth
    height = canvas.clientHeight
    const ratio = Math.min(window.devicePixelRatio || 1, width > 1100 ? 1.5 : 2)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    // A phone's address bar only changes the height: everything stays, the ground just moves
    if (width === oldWidth) {
      for (const p of [...flakes, ...loose]) p.y += height - oldHeight
      return
    }
    const columns = Math.ceil(width / STEP) + 1
    const previous = level
    level = new Float32Array(columns)
    shape = new Float32Array(columns)
    for (let i = 0; i < columns; i++) {
      const x = i * STEP
      shape[i] =
        0.84 +
        0.09 * Math.sin(x * 0.0061 + drift[0]) +
        0.05 * Math.sin(x * 0.0143 + drift[1]) +
        0.02 * Math.sin(x * 0.041 + drift[2])
      if (previous.length) level[i] = previous[Math.round((i / columns) * (previous.length - 1))]
    }
    const count = Math.round(clamp((width * height) / 6500, 70, 240))
    flakes = Array.from({ length: count }, () => newFlake({}, rand(-height * 0.9, -10)))
    glints = Array.from({ length: Math.round(width / 26) }, () => ({
      x: Math.random() * width,
      depth: Math.random() ** 1.6,
      phase: Math.random() * 6.3,
    }))
    const landings = (count * 80) / height
    quota = (width * height * MAX_SHARE * 0.84) / (FILL_TIME * landings)
  }

  const column = (x) => clamp(Math.round(x / STEP), 0, level.length - 1)

  /* --- Snow --------------------------------------------------------------- */

  function newFlake(f, y) {
    f.r = 1.6 + Math.random() ** 2 * 4.6
    f.x = Math.random() * width
    f.y = y
    f.vy = 30 + f.r * 14 + Math.random() * 20
    f.amp = rand(8, 34)
    f.freq = rand(0.4, 1.2)
    f.phase = Math.random() * 6.3
    return f
  }

  function throwSnow(x, y, vx, vy, r, drag = 0.7) {
    if (loose.length < 520) loose.push({ x, y, vx, vy, r, drag })
  }

  /** Adds `area` px² of snow around x, as a soft little heap. */
  function settle(x, area, limited = true) {
    const c = column(x)
    const reach = 5
    if (limited) area *= clamp((1 - level[c] / limit(c)) * 2.2, 0, 1)
    for (let i = -reach; i <= reach; i++) {
      const k = c + i
      if (k < 0 || k >= level.length) continue
      const weight = (1 + Math.cos((i / (reach + 1)) * Math.PI)) / (2 * (reach + 1))
      level[k] = Math.min(level[k] + (area / STEP) * weight, height * 0.18)
    }
  }

  function limit(c) {
    const top = ceiling * shape[c]
    if (!shelter || c < shelter.from || c > shelter.to) return Math.max(1, top)
    return Math.max(1, Math.min(top, shelter.level))
  }

  /** Keyboard users must see what they have focused: no snow in front of it. */
  function findShelter() {
    const el = document.activeElement
    shelter = null
    if (!el || el === document.body || !el.matches(':focus-visible')) return
    const box = el.getBoundingClientRect()
    if (box.height > 260 || box.top > height || box.bottom < height * 0.7) return
    shelter = {
      from: column(box.left - 28),
      to: column(box.right + 28),
      level: height - box.bottom - 10,
    }
  }

  function relax(dt) {
    const soften = clamp(dt * 1.3, 0, 0.22)
    for (let i = 0; i < level.length; i++) {
      const top = limit(i)
      // what is above the limit sinks (end of the page, focused control)
      if (level[i] > top) level[i] -= (level[i] - top) * clamp(dt * 3.5, 0, 1)
    }
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < level.length - 1; i++) {
        const d = level[i] - level[i + 1]
        const steep = Math.abs(d) - REPOSE
        let move = d * soften
        if (steep > 0) move += Math.sign(d) * steep * 0.24
        level[i] -= move
        level[i + 1] += move
      }
    }
  }

  /* --- Ploughing ---------------------------------------------------------- */

  function plough(x, y, vx, vy) {
    const c = column(x)
    const reach = Math.round(PLOUGH / STEP)
    let removed = 0
    for (let i = -reach; i <= reach; i++) {
      const k = c + i
      if (k < 0 || k >= level.length) continue
      const bowl = (i / reach) ** 2
      const floor = Math.max(0, height - y - 16 + bowl * 34)
      if (level[k] <= floor) continue
      removed += (level[k] - floor) * STEP
      level[k] = floor
    }
    if (removed < 6) return
    // half of it is pushed ahead, the other half flies
    const ahead = Math.sign(vx) || (Math.random() < 0.5 ? -1 : 1)
    settle(x + ahead * (PLOUGH + 14), removed * 0.4, false)
    const pieces = clamp(Math.round(removed / 55), 1, 9)
    const each = Math.sqrt((removed * 0.6) / pieces / 9)
    for (let i = 0; i < pieces; i++) {
      throwSnow(
        x + rand(-PLOUGH, PLOUGH) * 0.7,
        height - level[c] - rand(0, 12),
        clamp(vx, -900, 900) * rand(0.15, 0.55) + rand(-70, 70),
        clamp(vy, -900, 200) * 0.3 - rand(90, 330),
        clamp(each * rand(0.7, 1.4), 1.4, 6.5),
      )
    }
  }

  function moveTo(x, y) {
    const now = performance.now()
    if (pointer && now - pointer.at < 120) {
      const dt = Math.max(8, now - pointer.at) / 1000
      const dx = x - pointer.x
      const dy = y - pointer.y
      const steps = clamp(Math.ceil(Math.hypot(dx, dy) / 12), 1, 30)
      for (let i = 1; i <= steps; i++) {
        const px = pointer.x + (dx * i) / steps
        const py = pointer.y + (dy * i) / steps
        if (py > height - level[column(px)] - 14) plough(px, py, dx / dt, dy / dt)
      }
    }
    pointer = { x, y, at: now }
  }

  function onPointer(event) {
    if (event.pointerType !== 'touch') moveTo(event.clientX, event.clientY)
  }

  // Touch pointers are cancelled as soon as the page scrolls, touchmove goes on
  function onTouch(event) {
    const touch = event.touches[0]
    if (touch) moveTo(touch.clientX, touch.clientY)
  }

  function onScroll() {
    const dy = window.scrollY - scrollY
    scrollY = window.scrollY
    const force = Math.min(Math.abs(dy), 160)
    const pieces = Math.round(force / 9)
    for (let i = 0; i < pieces; i++) {
      const c = Math.floor(Math.random() * level.length)
      const take = Math.min(level[c] * 0.2, 6)
      if (take < 0.8) continue
      for (let k = Math.max(0, c - 6); k <= Math.min(level.length - 1, c + 6); k++) {
        level[k] = Math.max(0, level[k] - take * (1 - (Math.abs(k - c) / 7) ** 2) * 0.6)
      }
      // the page moving up drags the snow along, moving down only shakes it
      const lift = dy > 0 ? 130 + force * 3.2 : 60 + force * 0.8
      throwSnow(c * STEP, height - level[c], rand(-90, 90), -lift * rand(0.4, 1), rand(1.8, 4.6))
    }
  }

  /* --- Step --------------------------------------------------------------- */

  function fire(dt) {
    // out of the button, sweeping over the page; mostly towards the wider side
    const side = muzzle.x > width / 2 ? -1 : 1
    const sweep = 0.34 + 0.4 * Math.sin(time * 2.3)
    const pieces = Math.round(170 * dt * clamp(width / 900, 0.55, 1.2) + Math.random())
    for (let i = 0; i < pieces; i++) {
      const angle = sweep + rand(-0.16, 0.16)
      const speed = rand(0.5, 1.25) * clamp(width * 1.7, 700, 2300)
      throwSnow(
        muzzle.x,
        muzzle.y,
        side * Math.cos(angle) * speed,
        Math.sin(angle) * speed * 0.8,
        rand(1.4, 4.2),
        2.1,
      )
    }
  }

  function step(dt) {
    time += dt
    const toEnd = document.documentElement.scrollHeight - window.innerHeight - window.scrollY
    // on the last lines of the page only a thin layer: there is no scrolling past it
    const full = Math.min(height * MAX_SHARE, 185) * (toEnd < 60 ? 0.16 : 1)
    ceiling += (full - ceiling) * clamp(dt * 1.5, 0, 1)
    if ((shelterCheck -= dt) < 0) {
      shelterCheck = 0.2
      findShelter()
    }
    if (time < CANNON_TIME && !melting) fire(dt)

    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i]
      f.y += f.vy * dt
      f.sx = f.x + Math.sin(f.phase + time * f.freq) * f.amp
      if (f.y < height - level[column(f.sx)] + 1) continue
      if (melting) flakes.splice(i, 1)
      else {
        settle(f.sx, quota * (f.r / 3) ** 2)
        newFlake(f, -10)
      }
    }

    let kept = 0
    for (const p of loose) {
      const drag = Math.exp(-p.drag * dt)
      p.vx *= drag
      p.vy = p.vy * drag + (p.drag > 1 ? 210 : 820) * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      const landed = p.vy > 0 && p.y > height - level[column(p.x)]
      if (landed && !melting) settle(p.x, p.r * p.r * (p.drag > 1 ? 4 : 9))
      if (!landed && p.x > -40 && p.x < width + 40) loose[kept++] = p
    }
    loose.length = kept

    if (melting) {
      const keep = Math.exp(-2.6 * dt)
      for (let i = 0; i < level.length; i++) level[i] = Math.max(0, level[i] * keep - 26 * dt)
    }
    relax(dt)
  }

  /* --- Drawing ------------------------------------------------------------ */

  function surface(offset) {
    ctx.beginPath()
    ctx.moveTo(-STEP, height + 4)
    ctx.lineTo(-STEP, height - level[0] + offset)
    for (let i = 0; i < level.length - 1; i++) {
      const x = i * STEP
      const y = height - level[i] + offset
      const next = height - level[i + 1] + offset
      ctx.quadraticCurveTo(x, y, x + STEP / 2, (y + next) / 2)
    }
    ctx.lineTo(width + 40, height - level[level.length - 1] + offset)
    ctx.lineTo(width + 40, height + 4)
    ctx.closePath()
  }

  function drawPack() {
    let peak = 0
    for (const depth of level) if (depth > peak) peak = depth
    if (peak < 0.4) return
    // contour against white pages
    surface(-1.6)
    ctx.fillStyle = 'rgba(66,104,162,0.34)'
    ctx.fill()

    // Light from the upper left: the body is blue, and white copies of the same surface, moved
    // down and to the left, cover it except on the slopes that fall away to the right.
    surface(0)
    ctx.fillStyle = '#93b6de'
    ctx.fill()
    ctx.save()
    ctx.clip()
    for (const [dx, dy, alpha] of [
      [-3, 1.2, 0.3],
      [-8, 3, 0.4],
      [-16, 6, 0.55],
      [-30, 12, 0.7],
    ]) {
      ctx.save()
      ctx.translate(dx, dy)
      surface(0)
      ctx.fillStyle = `rgba(255,255,255,${alpha})`
      ctx.fill()
      ctx.restore()
    }
    const depth = ctx.createLinearGradient(0, height - peak, 0, height)
    depth.addColorStop(0, 'rgba(150,184,224,0)')
    depth.addColorStop(0.35, 'rgba(150,184,224,0.08)')
    depth.addColorStop(1, 'rgba(120,160,208,0.42)')
    ctx.fillStyle = depth
    ctx.fillRect(0, height - peak, width, peak)
    ctx.globalAlpha = 1
    ctx.fillStyle = '#ffffff'
    for (const g of glints) {
      const below = level[column(g.x)]
      if (below < 12) continue
      ctx.globalAlpha = Math.max(0, Math.sin(g.phase + time * 1.7)) * 0.9
      ctx.fillRect(g.x, height - below + 5 + g.depth * (below - 8), 1.6, 1.6)
    }
    ctx.restore()
    ctx.globalAlpha = 1
  }

  function draw() {
    ctx.clearRect(0, 0, width, height)
    if (time < CANNON_TIME + 1 && !melting) {
      const side = muzzle.x > width / 2 ? -1 : 1
      const fade = clamp(CANNON_TIME + 1 - time, 0, 1) * clamp(time * 3, 0, 1)
      for (let i = 0; i < 9; i++) {
        const t = (time * 0.9 + i / 9) % 1
        const angle = 0.34 + 0.4 * Math.sin((time - t * 0.5) * 2.3)
        const reach = t * clamp(width * 0.5, 220, 620)
        const size = 60 + t * 280
        ctx.globalAlpha = fade * (1 - t) * 0.75
        ctx.drawImage(
          fog,
          muzzle.x + side * Math.cos(angle) * reach - size / 2,
          muzzle.y + Math.sin(angle) * reach * 0.8 - size / 2,
          size,
          size,
        )
      }
      ctx.globalAlpha = 1
    }
    for (const f of flakes) {
      if (f.y > -10) ctx.drawImage(sprite, f.sx - f.r, f.y - f.r, f.r * 2, f.r * 2)
    }
    drawPack()
    for (const p of loose) {
      const r = p.r * 1.25
      ctx.drawImage(sprite, p.x - r, p.y - r, r * 2, r * 2)
    }
  }

  function tick(now) {
    // switched off and taken out of the page: nothing left to do
    if (!canvas.isConnected) {
      stop()
      return
    }
    frame = requestAnimationFrame(tick)
    const elapsed = now - last
    last = now
    const dt = clamp(elapsed / 1000, 0, 0.05)
    step(dt)
    draw()
    // A device that cannot keep up gets fewer flakes instead of a stuttering page
    slow = elapsed > 30 ? slow + 1 : Math.max(0, slow - 1)
    if (slow > 45 && flakes.length > 50) {
      flakes.length = Math.round(flakes.length * 0.6)
      slow = 0
    }
  }

  function start() {
    if (frame || document.hidden) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  function halt() {
    cancelAnimationFrame(frame)
    frame = 0
  }

  function onVisibility() {
    if (document.hidden) halt()
    else start()
  }

  const passive = { passive: true }
  window.addEventListener('resize', resize)
  window.addEventListener('pointermove', onPointer, passive)
  window.addEventListener('touchmove', onTouch, passive)
  window.addEventListener('scroll', onScroll, passive)
  document.addEventListener('visibilitychange', onVisibility)

  function stop() {
    halt()
    window.removeEventListener('resize', resize)
    window.removeEventListener('pointermove', onPointer)
    window.removeEventListener('touchmove', onTouch)
    window.removeEventListener('scroll', onScroll)
    document.removeEventListener('visibilitychange', onVisibility)
  }

  resize()
  start()

  return {
    /** Lets everything melt; stops by itself once the canvas has left the page. */
    melt() {
      melting = true
    },
  }
}
