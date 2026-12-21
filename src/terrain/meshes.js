// Tiny flat-shaded meshes for everything that stands on the mountain.
// Vertex layout: position (3), normal (3), part (1) – part 0 main colour, 1 snow, 2 accent.

function builder() {
  const data = []
  const tri = (a, b, c, part) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const l = Math.hypot(...n) || 1
    for (const p of [a, b, c]) data.push(...p, n[0] / l, n[1] / l, n[2] / l, part)
  }
  const quad = (a, b, c, d, part) => {
    tri(a, b, c, part)
    tri(a, c, d, part)
  }
  const box = (x0, y0, z0, x1, y1, z1, part, topPart = part) => {
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], part)
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], part)
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], part)
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], part)
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], topPart)
  }
  const cone = (y0, y1, r, sides, part) => {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2
      const b = ((i + 1) / sides) * Math.PI * 2
      tri(
        [Math.cos(b) * r, y0, Math.sin(b) * r],
        [Math.cos(a) * r, y0, Math.sin(a) * r],
        [0, y1, 0],
        part,
      )
    }
  }
  const done = () => new Float32Array(data)
  return { tri, quad, box, cone, done }
}

/** Fir with a snowy tip, height 1. */
export function treeMesh() {
  const m = builder()
  m.cone(0.04, 0.6, 0.3, 5, 0)
  m.cone(0.32, 0.86, 0.22, 5, 0)
  m.cone(0.62, 1.02, 0.135, 5, 1)
  return m.done()
}

/** House with a snowy gable roof and lit windows, 1 × 1 footprint. */
export function houseMesh() {
  const m = builder()
  m.box(-0.5, 0, -0.38, 0.5, 0.5, 0.38, 0)
  const [e, y, r] = [0.58, 0.46, 0.95]
  m.quad([-e, y, 0.5], [e, y, 0.5], [e, r, 0], [-e, r, 0], 1)
  m.quad([e, y, -0.5], [-e, y, -0.5], [-e, r, 0], [e, r, 0], 1)
  m.tri([0.5, 0.5, 0.38], [0.5, 0.5, -0.38], [0.5, r - 0.05, 0], 0)
  m.tri([-0.5, 0.5, -0.38], [-0.5, 0.5, 0.38], [-0.5, r - 0.05, 0], 0)
  for (const x of [-0.28, 0.18])
    m.quad([x, 0.16, 0.39], [x + 0.16, 0.16, 0.39], [x + 0.16, 0.36, 0.39], [x, 0.36, 0.39], 2)
  return m.done()
}

/** Village church: nave, tower and a pointed roof. */
export function churchMesh() {
  const m = builder()
  m.box(-0.2, 0, -0.32, 1.1, 0.5, 0.32, 0)
  m.quad([-0.2, 0.46, 0.4], [1.16, 0.46, 0.4], [1.16, 0.95, 0], [-0.2, 0.95, 0], 1)
  m.quad([1.16, 0.46, -0.4], [-0.2, 0.46, -0.4], [-0.2, 0.95, 0], [1.16, 0.95, 0], 1)
  m.tri([1.1, 0.5, 0.32], [1.1, 0.5, -0.32], [1.1, 0.93, 0], 0)
  m.box(-0.62, 0, -0.22, -0.18, 1.45, 0.22, 0)
  const t = 0.29
  const [cx, y0, y1] = [-0.4, 1.42, 2.3]
  const c = [
    [cx - t, y0, t],
    [cx + t, y0, t],
    [cx + t, y0, -t],
    [cx - t, y0, -t],
  ]
  for (let i = 0; i < 4; i++) m.tri(c[i], c[(i + 1) % 4], [cx, y1, 0], 2)
  return m.done()
}

/** Lift pylon: mast and cross-arm, height 1. */
export function pylonMesh() {
  const m = builder()
  m.box(-0.035, 0, -0.035, 0.035, 1, 0.035, 0)
  m.box(-0.3, 0.93, -0.03, 0.3, 1.0, 0.03, 0, 1)
  return m.done()
}

/** Box from 0 to 1 along z – stretched into cables and T-bars. */
export function beamMesh() {
  const m = builder()
  m.box(-0.5, -0.5, 0, 0.5, 0.5, 1, 0)
  return m.done()
}

/** Skier, height 1: skis, legs, jacket, head. */
export function skierMesh() {
  const m = builder()
  m.box(-0.24, 0, -0.75, -0.1, 0.06, 0.75, 2)
  m.box(0.1, 0, -0.75, 0.24, 0.06, 0.75, 2)
  m.box(-0.2, 0.06, -0.12, 0.2, 0.42, 0.14, 2)
  m.box(-0.27, 0.4, -0.17, 0.27, 0.82, 0.17, 0)
  m.box(-0.14, 0.82, -0.14, 0.14, 1.06, 0.14, 2)
  return m.done()
}
