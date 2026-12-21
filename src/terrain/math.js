// The few matrix and curve helpers the mountain needs (column-major, like WebGL).

export function perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2)
  const nf = 1 / (near - far)
  return [
    f / aspect,
    0,
    0,
    0,
    0,
    f,
    0,
    0,
    0,
    0,
    (far + near) * nf,
    -1,
    0,
    0,
    2 * far * near * nf,
    0,
  ]
}

export function lookAt(eye, target) {
  let [zx, zy, zz] = [eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]
  let l = Math.hypot(zx, zy, zz) || 1
  ;[zx, zy, zz] = [zx / l, zy / l, zz / l]
  // up = (0, 1, 0)
  let [xx, xy, xz] = [zz, 0, -zx]
  l = Math.hypot(xx, xz) || 1
  ;[xx, xz] = [xx / l, xz / l]
  const [yx, yy, yz] = [zy * xz - zz * xy, zz * xx - zx * xz, zx * xy - zy * xx]
  const dot = (ax, ay, az) => -(ax * eye[0] + ay * eye[1] + az * eye[2])
  return [
    xx,
    yx,
    zx,
    0,
    xy,
    yy,
    zy,
    0,
    xz,
    yz,
    zz,
    0,
    dot(xx, xy, xz),
    dot(yx, yy, yz),
    dot(zx, zy, zz),
    1,
  ]
}

export function multiply(a, b) {
  const out = Array.from({ length: 16 }, () => 0)
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      out[c * 4 + r] =
        a[r] * b[c * 4] +
        a[4 + r] * b[c * 4 + 1] +
        a[8 + r] * b[c * 4 + 2] +
        a[12 + r] * b[c * 4 + 3]
  return out
}

/**
 * Camera that circles around a target. Angles in degrees; `azimuth` 0 looks from the valley.
 * `shift` moves the picture sideways without changing the perspective (−1…1 = half a canvas).
 */
export function orbitCamera({ target, distance, azimuth, elevation, fov = 32, shift = 0 }, aspect) {
  const a = (azimuth * Math.PI) / 180
  const e = (elevation * Math.PI) / 180
  const eye = [
    target[0] + distance * Math.sin(a) * Math.cos(e),
    target[1] + distance * Math.sin(e),
    target[2] + distance * Math.cos(a) * Math.cos(e),
  ]
  const lens = perspective((fov * Math.PI) / 180, aspect, 0.05, 12)
  lens[8] = -shift
  const viewProj = multiply(lens, lookAt(eye, target))
  return { eye, viewProj }
}

/** Catmull-Rom through `points`, resampled to `count` points at equal distances. */
export function smoothPath(points, count = 160) {
  const dense = []
  const at = (i) => points[Math.min(points.length - 1, Math.max(0, i))]
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    for (let k = 0; k < 24; k++) {
      const t = k / 24
      dense.push(
        [0, 1].map(
          (c) =>
            0.5 *
            (2 * p1[c] +
              (p2[c] - p0[c]) * t +
              (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t +
              (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t),
        ),
      )
    }
  }
  dense.push(points[points.length - 1])
  const lengths = [0]
  for (let i = 1; i < dense.length; i++) {
    lengths.push(
      lengths[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]),
    )
  }
  const total = lengths[lengths.length - 1]
  const path = []
  let j = 0
  for (let i = 0; i < count; i++) {
    const want = (i / (count - 1)) * total
    while (j < lengths.length - 2 && lengths[j + 1] < want) j++
    const t = (want - lengths[j]) / (lengths[j + 1] - lengths[j] || 1)
    path.push([
      dense[j][0] + (dense[j + 1][0] - dense[j][0]) * t,
      dense[j][1] + (dense[j + 1][1] - dense[j][1]) * t,
    ])
  }
  return path
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const easeOut = (t) => 1 - Math.pow(1 - t, 3)
