/** One soft snowflake, pre-rendered. Pale blue instead of white, so it shows on white sections, too. */
export function flakeSprite() {
  const size = 48
  const half = size / 2
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half)
  gradient.addColorStop(0, 'rgba(214,229,246,1)')
  gradient.addColorStop(0.5, 'rgba(208,225,244,0.96)')
  gradient.addColorStop(1, 'rgba(196,216,240,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)
  return canvas
}
