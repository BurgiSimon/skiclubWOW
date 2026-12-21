// People. drawPerson: somebody standing around with a drink. drawSkier: the one who is racing,
// posed from the state of the simulation, drawn live every frame.

const SKIN = '#f0b48e'

const seg = (ctx, stroke, width, x1, y1, x2, y2) => {
  ctx.strokeStyle = stroke
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
}

const dot = (ctx, fill, x, y, rx, ry = rx, rotation = 0) => {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2)
  ctx.fill()
}

/** cheer: 0 arms down, 1 one arm up with a can, 2 both arms up. */
export function drawPerson(ctx, p) {
  const { x, y, jacket, yoke, pants, hat, cheer = 0, sitting = false } = p
  ctx.save()
  ctx.translate(x, y)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (sitting) {
    seg(ctx, pants, 7, -1, -17, -9, -12)
    seg(ctx, pants, 6, -9, -12, -10, -2)
  } else {
    seg(ctx, pants, 6.4, -4, -2, -3.4, -16)
    seg(ctx, pants, 6.4, 4, -2, 3.4, -16)
    seg(ctx, '#12151c', 5, -5, -1, -3.6, -1)
    seg(ctx, '#12151c', 5, 3.6, -1, 5, -1)
  }
  // arms behind the body
  seg(ctx, jacket, 5.4, 8, -31, 12, -19)
  if (!cheer) seg(ctx, jacket, 5.4, -8, -31, -12, -19)
  ctx.fillStyle = jacket
  ctx.beginPath()
  ctx.roundRect(-9, -36, 18, 23, [6, 6, 3, 3])
  ctx.fill()
  ctx.fillStyle = yoke
  ctx.beginPath()
  ctx.moveTo(-9, -29)
  ctx.lineTo(-9, -31)
  ctx.quadraticCurveTo(-8, -36.4, 0, -36.4)
  ctx.quadraticCurveTo(8, -36.4, 9, -31)
  ctx.lineTo(9, -29)
  ctx.quadraticCurveTo(0, -23, -9, -29)
  ctx.fill()
  ctx.globalAlpha = 0.18
  ctx.fillStyle = '#000'
  ctx.beginPath()
  ctx.roundRect(2, -36, 7, 23, [0, 6, 3, 0])
  ctx.fill()
  ctx.globalAlpha = 1
  if (cheer) {
    seg(ctx, jacket, 5.4, -8, -32, -14, -42)
    seg(ctx, jacket, 5, -14, -42, -13, -52)
    ctx.fillStyle = '#1b62c4'
    ctx.fillRect(-16, -62, 6, 10)
    ctx.fillStyle = '#dfe6f2'
    ctx.fillRect(-16, -62, 6, 2.4)
  }
  if (cheer === 2) {
    seg(ctx, jacket, 5.4, 8, -32, 14, -42)
    seg(ctx, jacket, 5, 14, -42, 14, -52)
  }
  dot(ctx, SKIN, 0, -41, 5.8, 6.2)
  ctx.fillStyle = hat
  ctx.beginPath()
  ctx.moveTo(-6.6, -42)
  ctx.quadraticCurveTo(-6.6, -50.5, 0, -50.5)
  ctx.quadraticCurveTo(6.6, -50.5, 6.6, -42)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** Colours of the skier; lit() tints them, a shadow palette is all one colour. */
export const SKIER_COLOURS = {
  ski: '#e1231a',
  skiTip: '#ffffff',
  boot: '#12151c',
  pants: '#b98552',
  pantsShade: '#946642',
  jacket: '#202a44',
  jacketLight: '#38466b',
  yoke: '#a9b2c6',
  glove: '#12151c',
  pole: '#5f6a85',
  helmet: '#12151c',
  helmetLight: '#454f6b',
  goggles: '#ff6a2b',
  gogglesLight: '#ffcf1a',
  hat: '#e1231a',
  hatLight: '#ff6a5e',
  logo: '#ffffff',
}

// Projection helpers: a = forward, b = sideways, h = height, for the current heading
let fx = 0
let fy = 0
let rx = 0
let ry = 0
const px = (a, b) => a * fx + b * rx
const py = (a, b, h) => (a * fy + b * ry) * 0.62 - h

function aim(angle) {
  fx = Math.sin(angle)
  fy = Math.cos(angle)
  rx = Math.cos(angle)
  ry = -Math.sin(angle)
}

function drawSkis(ctx, c, heading, wedge, spread) {
  ctx.lineCap = 'round'
  for (const s of [-1, 1]) {
    aim(heading - s * wedge)
    const sx = Math.cos(heading) * s * spread
    const sy = -Math.sin(heading) * s * spread
    const nose = wedge ? 20 : 27
    seg(ctx, c.ski, 4.8, sx - fx * 19, sy - fy * 19, sx + fx * nose, sy + fy * nose)
    seg(
      ctx,
      c.skiTip,
      4.8,
      sx + fx * (nose - 3),
      sy + fy * (nose - 3),
      sx + fx * (nose + 1),
      sy + fy * (nose + 1),
    )
    seg(ctx, c.skiTip, 1.5, sx - fx * 16, sy - fy * 16, sx - fx * 7, sy - fy * 7)
  }
}

/**
 * pose: { heading, turn (−1…1), tuck (0…1), brake, air (0…1), spin, beanie, skis }
 * The origin is the snow between the skis.
 */
export function drawSkier(ctx, c, pose) {
  const facing = pose.heading + pose.spin
  const wedge = pose.brake ? 0.32 : 0
  const { tuck, air } = pose
  const lean = pose.turn * 15
  const low = tuck * 9 + Math.abs(pose.turn) * 4

  if (pose.skis !== false) drawSkis(ctx, c, facing, wedge, pose.brake ? 9 : 6.5)

  aim(facing)
  const front = Math.cos(facing) > -0.15
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  const hipX = px(-3 - tuck * 3, lean * 0.55)
  const hipY = py(-3 - tuck * 3, lean * 0.55, 20 - low * 0.55)
  const chestX = px(4 + tuck * 8, lean * 0.95)
  const chestY = py(4 + tuck * 8, lean * 0.95, 33 - low * 1.15)
  const headX = px(6 + tuck * 13, lean * 1.12)
  const headY = py(6 + tuck * 13, lean * 1.12, 44.5 - low * 1.55)

  // legs
  for (const s of fy >= 0 ? [Math.sign(-rx * ry) || 1, -(Math.sign(-rx * ry) || 1)] : [-1, 1]) {
    const b = s * (pose.brake ? 9 : 6.5)
    const kx = px(5 + tuck * 2, b + lean * 0.3)
    const ky = py(5 + tuck * 2, b + lean * 0.3, 12 - low * 0.25)
    const shade = s * rx > 0
    seg(ctx, c.boot, 7, px(0, b), py(0, b, 2), px(1, b), py(1, b, 6))
    seg(ctx, shade ? c.pantsShade : c.pants, 7, px(1, b), py(1, b, 7), kx, ky)
    seg(ctx, shade ? c.pantsShade : c.pants, 7.4, kx, ky, hipX + rx * s * 3, hipY + ry * s * 2)
  }

  const arm = (s) => {
    const sx = chestX + rx * s * 7.6
    const sy = chestY + ry * s * 4.6 - 1
    let a = 13
    let b = s * 14 + lean * 0.7
    let h = 23 - low * 0.8
    let tipA = -6
    let tipB = s * 19 + lean * 0.4
    let tipH = 0
    if (tuck > 0.5) {
      a = 21
      b = s * 3 + lean * 0.8
      h = 25 - low * 0.6
      tipA = -17
      tipB = s * 11
      tipH = 18
    }
    if (air > 0.2) {
      a = 3
      b = s * 20
      h = 33 + (s * pose.turn > 0 ? 6 : 0)
      tipA = -14
      tipB = s * 28
      tipH = 16
    }
    const hx = px(a, b)
    const hy = py(a, b, h)
    seg(ctx, c.pole, 1.8, hx, hy, px(tipA, tipB), py(tipA, tipB, tipH))
    seg(ctx, s * rx > 0 ? c.jacket : c.jacketLight, 5.6, sx, sy, hx, hy)
    dot(ctx, c.glove, hx, hy, 3.2)
  }
  // the arm further away first
  const far = ry > 0 ? -1 : 1
  arm(far)

  // jacket: dark, light side to the sun, grey yoke across the shoulders
  seg(ctx, c.jacket, 16, hipX, hipY - 3, chestX, chestY)
  seg(ctx, c.jacketLight, 6, hipX - 4.6, hipY - 3, chestX - 4.6, chestY)
  const dx = chestX - hipX
  const dy = chestY - hipY + 3
  seg(ctx, c.yoke, 16.4, hipX + dx * 0.86, hipY - 3 + dy * 0.86, chestX, chestY - 1)
  if (!front) {
    ctx.fillStyle = c.logo
    ctx.fillRect(chestX - 3, chestY + 5, 6, 5)
  }
  arm(-far)

  // head
  dot(ctx, c.helmet, headX, headY, 7.6, 7.4)
  dot(ctx, c.helmetLight, headX - 2.6, headY - 3, 3.4, 2.6)
  if (front) {
    const look = fx * 4.2
    const w = 5.6 * Math.max(0.35, fy * 0.5 + 0.5)
    dot(ctx, c.goggles, headX + look, headY + 1.6, w, 3)
    dot(ctx, c.gogglesLight, headX + look - w * 0.35, headY + 0.9, w * 0.4, 1.4)
  }
  if (pose.beanie) {
    ctx.fillStyle = c.hat
    ctx.beginPath()
    ctx.moveTo(headX - 8.2, headY - 1.4)
    ctx.quadraticCurveTo(headX - 8, headY - 11, headX, headY - 11)
    ctx.quadraticCurveTo(headX + 8, headY - 11, headX + 8.2, headY - 1.4)
    ctx.closePath()
    ctx.fill()
    seg(ctx, c.hatLight, 3, headX - 7, headY - 2.4, headX + 7, headY - 2.4)
    dot(ctx, c.logo, headX, headY - 13, 3.6)
  }
}

/** t: seconds since the crash, up to 1.3. Tumbles, sits, gets up. */
export function drawCrash(ctx, c, t, heading, still) {
  const roll = still ? 1.4 : Math.min(1, t / 0.8)
  const eased = 1 - (1 - Math.min(1, roll)) ** 2
  // Skis have opened (thank you, bindings) and go their own way
  for (const s of [-1, 1]) {
    ctx.save()
    ctx.translate(s * (10 + 34 * eased), 8 + (s > 0 ? 30 : 14) * eased)
    ctx.rotate(-heading + s * eased * 2.1)
    seg(ctx, c.ski, 4.8, 0, -20, 0, 24)
    seg(ctx, c.skiTip, 4.8, 0, 21, 0, 25)
    ctx.restore()
  }
  if (t < 0.8 && !still) {
    const hop = Math.sin(roll * Math.PI) * 16
    ctx.save()
    ctx.translate(0, -17 - hop)
    ctx.rotate(eased * Math.PI * 4 * (heading < 0 ? -1 : 1))
    ctx.translate(0, 22)
    drawSkier(ctx, c, {
      heading: 0,
      turn: 0.4,
      tuck: 0.2,
      brake: false,
      air: 1,
      spin: 0,
      skis: false,
    })
    ctx.restore()
    return
  }
  // sitting in the snow, thinking about it
  const up = still ? 0 : Math.max(0, Math.min(1, (t - 1) / 0.3))
  ctx.save()
  ctx.translate(0, 6 * (1 - up))
  ctx.lineCap = 'round'
  if (up < 0.5) {
    seg(ctx, c.pants, 7, -2, -8, -13, 2)
    seg(ctx, c.pantsShade, 7, 3, -8, 14, 2)
    seg(ctx, c.boot, 7, -14, 3, -16, 1)
    seg(ctx, c.boot, 7, 15, 3, 17, 1)
    seg(ctx, c.jacket, 16, 0, -11, 0, -23)
    seg(ctx, c.jacketLight, 6, -4.6, -11, -4.6, -23)
    seg(ctx, c.yoke, 16.4, 0, -22, 0, -24)
    seg(ctx, c.jacketLight, 5.6, -7, -23, -13, -10)
    seg(ctx, c.jacket, 5.6, 7, -23, 12, -33)
    dot(ctx, c.glove, 12, -34, 3.2)
    dot(ctx, c.helmet, 0, -36, 7.6)
    dot(ctx, c.helmetLight, -2.6, -39, 3.4, 2.6)
    dot(ctx, c.goggles, 2, -34, 5.4, 3, 0.25)
  } else {
    drawSkier(ctx, c, {
      heading: 0,
      turn: 0,
      tuck: 0.4 * (1 - up),
      brake: false,
      air: 0,
      spin: 0,
      skis: false,
    })
  }
  ctx.restore()
}
