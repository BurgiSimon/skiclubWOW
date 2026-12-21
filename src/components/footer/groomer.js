// The snow groomer, drawn from the side in its own units (about 100 × 60), driving to the right.

import { BOOT_PATH } from '../brand/brand-paths.js'
import { line, poly, tint, vertical } from './brush.js'

let boot = null

export function drawGroomer(ctx, { roll, beacon }) {
  boot ??= new Path2D(BOOT_PATH)

  // shadow
  ctx.fillStyle = tint('#0b1838', 0.42)
  ctx.beginPath()
  ctx.ellipse(-4, 3, 50, 6.5, 0, 0, Math.PI * 2)
  ctx.fill()

  // tiller and comb: they leave the corduroy behind
  line(
    ctx,
    [
      [-34, -13],
      [-46, -12],
      [-50, -5],
    ],
    '#0b1020',
    3,
  )
  poly(
    ctx,
    [
      [-60, 1.5],
      [-57, -7],
      [-45, -8],
      [-42, 1.5],
    ],
    '#1a2747',
  )
  ctx.fillStyle = tint('#a9c6e3', 0.6)
  ctx.fillRect(-57, -8.4, 13, 1)
  poly(
    ctx,
    [
      [-68, 3],
      [-60, -1.5],
      [-58, 3],
    ],
    '#0b1020',
  )

  // blade with a roll of snow in front of it
  line(
    ctx,
    [
      [30, -10],
      [44, -9],
    ],
    '#0b1020',
    3.4,
  )
  ctx.beginPath()
  ctx.moveTo(45, -19)
  ctx.quadraticCurveTo(41, -8, 48, 2.5)
  ctx.lineTo(51, 2)
  ctx.quadraticCurveTo(45.5, -8, 48.5, -19)
  ctx.closePath()
  ctx.fillStyle = '#e1231a'
  ctx.fill()
  ctx.fillStyle = '#eef5fc'
  ctx.beginPath()
  ctx.ellipse(54, -1.5, 7.5, 5, -0.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(52 + Math.sin(roll * 0.5) * 1.5, -5.5, 3, 0, Math.PI * 2)
  ctx.fill()

  // tracks
  ctx.beginPath()
  ctx.moveTo(-32, -15)
  ctx.lineTo(28, -15)
  ctx.quadraticCurveTo(37, -14, 35, -8)
  ctx.quadraticCurveTo(32, 0, 24, 1.5)
  ctx.lineTo(-30, 1.5)
  ctx.quadraticCurveTo(-38, 0, -38, -7)
  ctx.quadraticCurveTo(-38, -14, -32, -15)
  ctx.closePath()
  ctx.fillStyle = '#080d1c'
  ctx.fill()
  ctx.save()
  ctx.setLineDash([2.2, 2.6])
  ctx.lineDashOffset = -roll
  ctx.strokeStyle = '#33466f'
  ctx.lineWidth = 1.7
  ctx.stroke()
  ctx.restore()
  for (const x of [-28, -16.5, -5, 6.5, 18, 28]) {
    const r = x === 28 || x === -28 ? 4 : 4.8
    ctx.fillStyle = '#263a66'
    ctx.beginPath()
    ctx.arc(x, -6.6, r, 0, Math.PI * 2)
    ctx.fill()
    const a = roll / r
    line(
      ctx,
      [
        [x - Math.cos(a) * r * 0.7, -6.6 - Math.sin(a) * r * 0.7],
        [x + Math.cos(a) * r * 0.7, -6.6 + Math.sin(a) * r * 0.7],
      ],
      '#0b1020',
      1,
    )
  }

  // body
  const red = vertical(ctx, -34, -13, [
    [0, '#f0463a'],
    [0.4, '#d3211a'],
    [1, '#8d130e'],
  ])
  poly(
    ctx,
    [
      [-38, -15],
      [-39, -29],
      [-36, -32],
      [-2, -32],
      [2, -28],
      [38, -26],
      [40, -19],
      [36, -15],
    ],
    red,
  )
  ctx.fillStyle = tint('#0b1020', 0.55)
  for (let i = 0; i < 6; i++) ctx.fillRect(-34 + i * 3.2, -28, 1.6, 8)
  ctx.fillStyle = tint('#ffffff', 0.85)
  ctx.fillRect(-36, -33, 33, 1.8)

  // cab, raked forward
  poly(
    ctx,
    [
      [-4, -27],
      [-3, -51],
      [1, -55],
      [23, -55],
      [27, -51],
      [34, -27],
    ],
    red,
  )
  poly(
    ctx,
    [
      [0, -30],
      [0.5, -49],
      [3, -51.5],
      [21, -51.5],
      [23.5, -49],
      [30, -30],
    ],
    '#1b2f5e',
  )
  // warm light of the instruments, and somebody who takes the job seriously
  ctx.fillStyle = vertical(ctx, -48, -29, [
    [0, tint('#ffb35c', 0.05)],
    [1, tint('#ffb35c', 0.55)],
  ])
  poly(ctx, [
    [0, -30],
    [0.5, -49],
    [3, -51.5],
    [21, -51.5],
    [23.5, -49],
    [30, -30],
  ])
  ctx.fill()
  ctx.fillStyle = '#0b1020'
  ctx.beginPath()
  ctx.roundRect(6, -41, 9.5, 12, 3)
  ctx.fill()
  line(
    ctx,
    [
      [14, -37],
      [21, -34],
    ],
    '#0b1020',
    2,
  )
  ctx.fillStyle = '#d99a6c'
  ctx.beginPath()
  ctx.arc(11.6, -43.4, 3.1, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#0b1020'
  ctx.beginPath()
  ctx.arc(11.3, -44.4, 3.4, Math.PI, 0)
  ctx.fill()
  // door post
  ctx.fillStyle = '#b81710'
  ctx.fillRect(17.2, -52, 1.7, 24)

  // the club's boot on the door
  ctx.save()
  ctx.translate(-27, -27.5)
  ctx.scale(0.058, 0.058)
  ctx.translate(180, 0)
  ctx.fillStyle = '#ffffff'
  ctx.fill(boot)
  ctx.restore()

  // roof: snow, work lights, beacon
  ctx.fillStyle = '#eef5fc'
  ctx.beginPath()
  ctx.roundRect(-2, -57, 20, 2.6, 1.3)
  ctx.fill()
  ctx.fillStyle = '#0b1020'
  ctx.fillRect(18, -58.5, 8, 3.4)
  ctx.fillStyle = '#fffbe9'
  ctx.fillRect(23.6, -58.2, 2.6, 2.8)
  ctx.fillRect(36.4, -24, 2.6, 3)
  ctx.fillStyle = beacon > 0.5 ? '#ffb52e' : '#8a5312'
  ctx.beginPath()
  ctx.roundRect(3, -61, 4.4, 4, [2, 2, 0, 0])
  ctx.fill()
}
