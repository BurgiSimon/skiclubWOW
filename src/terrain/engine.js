// Draws the mountain with plain WebGL2 – no three.js. The engine is a dumb renderer: components
// pass a `view` (camera, sun, map look, selected run …) and it draws exactly that.
import { HALF, HEIGHT_SCALE, SIZE, SUN_AZIMUTH } from './constants.js'
import { loadHeightfield } from './heightfield.js'
import { clamp, orbitCamera, smoothPath } from './math.js'
import * as meshes from './meshes.js'
import { JACKETS, LIFT, VILLAGE } from './resort.js'
import * as shaders from './shaders.js'

const PROP_FLOATS = 15 // place 4, scale 3, colour 3, accent 3, light 2
const SUN_DIR = [Math.cos(SUN_AZIMUTH), Math.sin(SUN_AZIMUTH)]
const MASK_SIZE = 1024

function seeded(seed) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

/* The page shows the same mountain twice (hero, agenda). What does not belong to a WebGL context is
   computed once: the surface depends on the height field alone, the rest also on the runs. */
let surface = null
const prepared = new Map()

/** Normal x/z (−1…1), horizon angle and occlusion for every height sample. */
function computeSurface({ heights, horizon, occlusion }) {
  const result = new Float32Array(SIZE * SIZE * 4)
  const cell = 2 / (SIZE - 1)
  const at = (i, j) => heights[clamp(j, 0, SIZE - 1) * SIZE + clamp(i, 0, SIZE - 1)]
  // light is stored at half the resolution: interpolate, or the shadows get stairs
  const halfRes = (map, i, j) => {
    const fx = clamp((i - 0.5) / 2, 0, HALF - 1.001)
    const fy = clamp((j - 0.5) / 2, 0, HALF - 1.001)
    const k = Math.floor(fy) * HALF + Math.floor(fx)
    const [u, v] = [fx % 1, fy % 1]
    return (
      (map[k] * (1 - u) + map[k + 1] * u) * (1 - v) +
      (map[k + HALF] * (1 - u) + map[k + HALF + 1] * u) * v
    )
  }
  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      const index = (j * SIZE + i) * 4
      const west = at(i - 1, j - 1) + 2 * at(i - 1, j) + at(i - 1, j + 1)
      const east = at(i + 1, j - 1) + 2 * at(i + 1, j) + at(i + 1, j + 1)
      const back = at(i - 1, j - 1) + 2 * at(i, j - 1) + at(i + 1, j - 1)
      const front = at(i - 1, j + 1) + 2 * at(i, j + 1) + at(i + 1, j + 1)
      const nx = (west - east) / (8 * cell)
      const nz = (back - front) / (8 * cell)
      const len = Math.hypot(nx, 1, nz)
      result[index] = nx / len
      result[index + 1] = nz / len
      result[index + 2] = halfRes(horizon, i, j) / 255
      result[index + 3] = halfRes(occlusion, i, j) / 255
    }
  }
  return result
}

export const DEFAULT_VIEW = {
  camera: { target: [0.1, 0.2, -0.1], distance: 2.2, azimuth: 0, elevation: 14, fov: 32 },
  sun: 0.9,
  map: 0,
  night: 0,
  fog: [0.8, 0.88, 0.96],
  fogRange: [2.2, 4.2],
  drawn: 0,
  selected: -1,
  pulse: 0,
  snow: 0,
  grow: 1,
  time: 0,
  skiers: true,
}

/**
 * @param canvas   target canvas (transparent where there is no mountain)
 * @param runs     `[{ path, colour: [r,g,b], dashed }]`, at most 8
 * @param options  `detail` 'high' | 'low', `skierRun` index of the run the club skis down
 */
export async function createTerrain(canvas, runs = [], { detail = 'high', skierRun = 0 } = {}) {
  const field = await loadHeightfield()
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    powerPreference: 'low-power',
  })
  if (!gl) return null

  const low = detail === 'low'
  const paths = runs.map((run) => smoothPath(run.path))
  let resources = null

  /* --- GL helpers --- */

  function program(vertex, fragment) {
    const p = gl.createProgram()
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        throw new Error(gl.getShaderInfoLog(shader) || 'Shader')
      }
      gl.attachShader(p, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(gl.getProgramInfoLog(p) || 'Program')
    }
    const uniforms = {}
    const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS)
    for (let i = 0; i < count; i++) {
      const name = gl.getActiveUniform(p, i).name.replace('[0]', '')
      uniforms[name] = gl.getUniformLocation(p, name)
    }
    return { p, u: uniforms }
  }

  function texture(unit, source, { width, height, nearest = false, mipmap = false } = {}) {
    // half floats for the normals: 8 bits show as bands when the sun grazes the slopes
    const t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
    if (width) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.FLOAT, source)
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source)
    }
    const filter = nearest ? gl.NEAREST : gl.LINEAR
    if (mipmap) gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      mipmap ? gl.LINEAR_MIPMAP_LINEAR : filter,
    )
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }

  /* --- data that survives a lost context --- */

  surface ??= computeSurface(field)
  const surfaceAt = (x, z) => {
    const i = clamp(Math.round(((x + 1) / 2) * (SIZE - 1)), 0, SIZE - 1)
    const j = clamp(Math.round(((z + 1) / 2) * (SIZE - 1)), 0, SIZE - 1)
    const index = (j * SIZE + i) * 4
    const [nx, nz, horizon, open] = surface.subarray(index, index + 4)
    return {
      up: Math.sqrt(Math.max(0, 1 - nx * nx - nz * nz)),
      light: [horizon * (Math.PI / 2), 0.35 + 0.65 * open ** 2],
    }
  }

  // Two small canvases carry the runs: which run a spot belongs to, and how strongly it is painted
  function paintRuns() {
    const make = () => {
      const c = document.createElement('canvas')
      c.width = c.height = MASK_SIZE
      const ctx = c.getContext('2d', { willReadFrequently: true })
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, MASK_SIZE, MASK_SIZE)
      ctx.lineJoin = 'round'
      return [c, ctx]
    }
    const px = (v) => ((v + 1) / 2) * MASK_SIZE
    const [ids, idCtx] = make()
    const [mask, maskCtx] = make()
    maskCtx.globalCompositeOperation = 'lighter'
    paths.forEach((path, index) => {
      idCtx.lineWidth = 15
      idCtx.lineCap = 'butt'
      for (let i = 0; i < path.length - 1; i++) {
        const ahead = path[Math.min(path.length - 1, i + 2)]
        idCtx.strokeStyle = `rgb(${(index + 1) * 28}, ${Math.round((i / (path.length - 1)) * 255)}, 0)`
        idCtx.beginPath()
        idCtx.moveTo(px(path[i][0]), px(path[i][1]))
        idCtx.lineTo(px(ahead[0]), px(ahead[1]))
        idCtx.stroke()
      }
      const trace = () => {
        maskCtx.beginPath()
        path.forEach(([x, z], i) => maskCtx[i ? 'lineTo' : 'moveTo'](px(x), px(z)))
        maskCtx.stroke()
      }
      maskCtx.lineCap = 'round'
      maskCtx.setLineDash([])
      if (!runs[index].dashed) {
        for (const [width, value] of [
          [26, 70],
          [20, 80],
          [14, 105],
        ]) {
          maskCtx.lineWidth = width
          maskCtx.strokeStyle = `rgb(0, ${value}, 0)`
          trace()
        }
      }
      maskCtx.lineCap = runs[index].dashed ? 'butt' : 'round'
      maskCtx.setLineDash(runs[index].dashed ? [11, 8] : [])
      maskCtx.lineWidth = 5.5
      maskCtx.strokeStyle = 'rgb(255, 0, 0)'
      trace()
    })
    const pixels = maskCtx.getImageData(0, 0, MASK_SIZE, MASK_SIZE).data
    const onRun = (x, z) => {
      const i = Math.round(((x + 1) / 2) * (MASK_SIZE - 1))
      const j = Math.round(((z + 1) / 2) * (MASK_SIZE - 1))
      const at = (j * MASK_SIZE + i) * 4
      return pixels[at] + pixels[at + 1] > 20
    }
    return { ids, mask, onRun }
  }

  /* --- props --- */

  const place = (
    list,
    x,
    z,
    { turn = 0, scale, colour, accent = [0.1, 0.1, 0.12], y, lift = 0 },
  ) => {
    const { light } = surfaceAt(x, z)
    list.push(
      x,
      (y ?? field.heightAt(x, z)) + lift,
      z,
      turn,
      ...scale,
      ...colour,
      ...accent,
      ...light,
    )
  }

  function buildTrees(onRun) {
    const random = seeded(77)
    const list = []
    const wanted = low ? 1100 : 2600
    const clump = (x, z) =>
      Math.sin(x * 9.1 + 1.3) * Math.cos(z * 8.3 - 0.7) + 0.6 * Math.sin(x * 21 + z * 17) + 0.25
    for (let tries = 0; tries < wanted * 14 && list.length < wanted * PROP_FLOATS; tries++) {
      const x = random() * 1.84 - 0.92
      const z = random() * 1.75 - 0.85
      const y = field.heightAt(x, z)
      const h = y / HEIGHT_SCALE
      const { up } = surfaceAt(x, z)
      const valley = h < 0.03
      if (h > 0.44 || up < 0.74 || onRun(x, z)) continue
      if (Math.hypot(x - VILLAGE.x, (z - VILLAGE.z) * 1.3) < 0.2) continue
      if (
        Math.abs(
          x -
            (LIFT.from[0] +
              (LIFT.to[0] - LIFT.from[0]) * ((z - LIFT.from[1]) / (LIFT.to[1] - LIFT.from[1]))),
        ) < 0.022 &&
        z > LIFT.to[1] - 0.03 &&
        z < LIFT.from[1] + 0.03
      )
        continue
      const density = clump(x, z) + (h > 0.36 ? -0.7 : 0) - (valley ? 1.0 : 0)
      if (density < random() * 0.9 - 0.15) continue
      const size = (0.026 + random() * 0.022) * (h > 0.34 ? 0.72 : 1)
      const tint = random() * 0.05
      place(list, x, z, {
        turn: random() * 6.28,
        scale: [size, size * (1 + random() * 0.35), size],
        colour: [0.07 + tint, 0.19 + tint, 0.23 + tint],
        lift: -0.002,
      })
    }
    return list
  }

  function buildVillage() {
    const random = seeded(4703) // postcode of Kestenholz
    const houses = []
    const lamp = [1.0, 0.78, 0.36]
    const walls = [
      [0.93, 0.89, 0.8],
      [0.86, 0.78, 0.66],
      [0.78, 0.55, 0.38],
      [0.95, 0.94, 0.9],
      [0.62, 0.42, 0.3],
    ]
    for (let i = 0; i < 44; i++) {
      const a = random() * Math.PI * 2
      const r = Math.sqrt(random()) * 0.19
      const x = VILLAGE.x + Math.cos(a) * r * 1.35
      const z = VILLAGE.z + Math.sin(a) * r * 0.62
      if (Math.hypot(x - VILLAGE.church[0], z - VILLAGE.church[1]) < 0.045) continue
      const s = 0.02 + random() * 0.012
      place(houses, x, z, {
        turn: Math.round(random() * 3) * 0.8 + 0.2,
        scale: [s * 1.25, s, s],
        colour: walls[Math.floor(random() * walls.length)],
        accent: lamp,
      })
    }
    // the hut at the Paradisli, a little above the village
    place(houses, -0.11, 0.6, {
      turn: 0.3,
      scale: [0.04, 0.024, 0.026],
      colour: [0.45, 0.3, 0.2],
      accent: lamp,
    })
    const church = []
    place(church, ...VILLAGE.church, {
      turn: 0.25,
      scale: [0.042, 0.042, 0.042],
      colour: [0.95, 0.93, 0.88],
      accent: [0.62, 0.2, 0.14],
    })
    return { houses, church }
  }

  // Lift: pylons up to the halfway point and a cable that simply ends there
  const liftPoints = Array.from({ length: LIFT.pylons }, (_, i) => {
    const t = i / (LIFT.pylons - 1)
    const x = LIFT.from[0] + (LIFT.to[0] - LIFT.from[0]) * t
    const z = LIFT.from[1] + (LIFT.to[1] - LIFT.from[1]) * t
    return [x, field.heightAt(x, z) + 0.05, z]
  })
  const liftTurn = Math.atan2(LIFT.to[0] - LIFT.from[0], LIFT.to[1] - LIFT.from[1])

  function buildLift() {
    const pylons = []
    const beams = []
    const steel = [0.16, 0.18, 0.22]
    for (const [x, , z] of liftPoints) {
      place(pylons, x, z, { turn: liftTurn, scale: [0.05, 0.05, 0.05], colour: steel })
    }
    const side = [Math.cos(liftTurn), -Math.sin(liftTurn)]
    // every cable span is cut into short level pieces: the beam mesh cannot tilt
    for (let i = 0; i < liftPoints.length - 1; i++) {
      const [a, b] = [liftPoints[i], liftPoints[i + 1]]
      for (const s of [-1, 1]) {
        const cuts = 14
        for (let k = 0; k < cuts; k++) {
          const t = k / cuts
          const sag = Math.sin((t + 0.5 / cuts) * Math.PI) * 0.006
          const x = a[0] + (b[0] - a[0]) * t + side[0] * 0.0135 * s
          const z = a[2] + (b[2] - a[2]) * t + side[1] * 0.0135 * s
          const y = a[1] + (b[1] - a[1]) * (t + 0.5 / cuts) - sag
          const length = (Math.hypot(b[0] - a[0], b[2] - a[2]) / cuts) * 1.15
          place(beams, x, z, { turn: liftTurn, scale: [0.0016, 0.0026, length], colour: steel, y })
        }
      }
    }
    return { pylons, beams }
  }

  const key = JSON.stringify([detail, runs.map(({ path, dashed }) => [path, dashed])])
  if (!prepared.has(key)) {
    const { ids, mask, onRun } = paintRuns()
    prepared.set(key, { ids, mask, trees: buildTrees(onRun), ...buildVillage(), ...buildLift() })
  }
  const statics = prepared.get(key)

  // 18 members on their way down, one after the other
  const skierData = new Float32Array(18 * PROP_FLOATS)
  function moveSkiers(time, run) {
    const skierPath = paths[run] ?? paths[skierRun]
    if (!skierPath) return 0
    const last = skierPath.length - 1
    for (let i = 0; i < 18; i++) {
      const t = (time * 0.021 + i / 18 + Math.sin(i * 7.3) * 0.012 + 1) % 1
      const f = t * last
      const k = Math.min(last - 1, Math.floor(f))
      const [a, b] = [skierPath[k], skierPath[k + 1]]
      const dx = b[0] - a[0]
      const dz = b[1] - a[1]
      const len = Math.hypot(dx, dz) || 1
      const phase = t * 95 + i * 1.7
      const swing = Math.sin(phase) * 0.0135
      const x = a[0] + dx * (f - k) + (-dz / len) * swing
      const z = a[1] + dz * (f - k) + (dx / len) * swing
      const heading = Math.atan2(dx, dz) + Math.cos(phase) * -0.75
      const size = 0.021 * Math.min(1, t * 30, (1 - t) * 30)
      const { light } = surfaceAt(x, z)
      const jacket = JACKETS[i % JACKETS.length]
      skierData.set(
        [
          x,
          field.heightAt(x, z),
          z,
          heading,
          size,
          size,
          size,
          ...jacket,
          0.09,
          0.1,
          0.13,
          ...light,
        ],
        i * PROP_FLOATS,
      )
    }
    return 18
  }

  /* --- GPU resources (rebuilt after a lost context) --- */

  function setup() {
    const step = low ? 2 : 1
    const side = Math.floor((SIZE - 1) / step) + 1
    const grid = new Float32Array(side * side * 3)
    for (let j = 0; j < side; j++)
      for (let i = 0; i < side; i++) {
        const at = (j * side + i) * 3
        const [gi, gj] = [Math.min(SIZE - 1, i * step), Math.min(SIZE - 1, j * step)]
        grid[at] = (gi / (SIZE - 1)) * 2 - 1
        grid[at + 1] = (gj / (SIZE - 1)) * 2 - 1
        grid[at + 2] = field.heights[gj * SIZE + gi]
      }
    const index = new Uint32Array((side - 1) * (side - 1) * 6)
    let k = 0
    for (let j = 0; j < side - 1; j++)
      for (let i = 0; i < side - 1; i++) {
        const a = j * side + i
        index.set([a, a + side, a + 1, a + 1, a + side, a + side + 1], k)
        k += 6
      }

    const terrain = program(shaders.terrainVertex, shaders.terrainFragment)
    const prop = program(shaders.propVertex, shaders.propFragment)
    const snow = program(shaders.snowVertex, shaders.snowFragment)

    const terrainVao = gl.createVertexArray()
    gl.bindVertexArray(terrainVao)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, grid, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 12, 8)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW)

    const instanced = (mesh, data, usage = gl.STATIC_DRAW) => {
      const vao = gl.createVertexArray()
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW)
      for (const [loc, size, offset] of [
        [0, 3, 0],
        [1, 3, 12],
        [2, 1, 24],
      ]) {
        gl.enableVertexAttribArray(loc)
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 28, offset)
      }
      const buffer = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, data, usage)
      const stride = PROP_FLOATS * 4
      for (const [loc, size, offset] of [
        [3, 4, 0],
        [4, 3, 16],
        [5, 3, 28],
        [6, 3, 40],
        [7, 2, 52],
      ]) {
        gl.enableVertexAttribArray(loc)
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset)
        gl.vertexAttribDivisor(loc, 1)
      }
      return { vao, buffer, vertices: mesh.length / 7, count: data.length / PROP_FLOATS }
    }

    const f32 = (list) => new Float32Array(list)
    const props = [
      instanced(meshes.treeMesh(), f32(statics.trees)),
      instanced(meshes.houseMesh(), f32(statics.houses)),
      instanced(meshes.churchMesh(), f32(statics.church)),
      instanced(meshes.pylonMesh(), f32(statics.pylons)),
      instanced(meshes.beamMesh(), f32(statics.beams)),
    ]
    const skiers = instanced(meshes.skierMesh(), skierData, gl.DYNAMIC_DRAW)
    const snowVao = gl.createVertexArray()
    gl.bindVertexArray(null)

    texture(0, surface, { width: SIZE, height: SIZE, mipmap: false })
    texture(1, statics.ids, { nearest: true })
    texture(2, statics.mask, { mipmap: true })

    resources = {
      terrain,
      prop,
      snow,
      terrainVao,
      indexCount: index.length,
      props,
      skiers,
      snowVao,
    }
  }

  function onLost(event) {
    event.preventDefault()
    resources = null
  }
  function onRestored() {
    setup()
  }
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)
  setup()

  /* --- drawing --- */

  let lastCamera = null
  const box = { width: 1, height: 1 } // CSS pixels; kept so that project() never reads layout

  function resize(maxRatio = 2) {
    const ratio = Math.min(window.devicePixelRatio || 1, maxRatio)
    box.width = canvas.clientWidth
    box.height = canvas.clientHeight
    const width = Math.max(1, Math.round(box.width * ratio))
    const height = Math.max(1, Math.round(box.height * ratio))
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
  }

  function render(view) {
    const v = { ...DEFAULT_VIEW, ...view }
    lastCamera = orbitCamera(v.camera, canvas.width / Math.max(1, canvas.height))
    if (!resources || gl.isContextLost()) return
    const { eye, viewProj } = lastCamera
    const { terrain, prop, snow } = resources

    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.DEPTH_TEST)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

    const shared = ({ p, u }) => {
      gl.useProgram(p)
      gl.uniformMatrix4fv(u.uViewProj, false, viewProj)
      gl.uniform3fv(u.uEye, eye)
      if (u.uSun) gl.uniform1f(u.uSun, v.sun)
      if (u.uSunDir) gl.uniform2fv(u.uSunDir, SUN_DIR)
      if (u.uMap) gl.uniform1f(u.uMap, v.map)
      if (u.uFog) gl.uniform3fv(u.uFog, v.fog)
      if (u.uFogRange) gl.uniform2fv(u.uFogRange, v.fogRange)
      if (u.uNight) gl.uniform1f(u.uNight, v.night)
      return u
    }

    let u = shared(terrain)
    gl.uniform1i(u.uSurface, 0)
    gl.uniform1i(u.uRunIds, 1)
    gl.uniform1i(u.uRunMask, 2)
    const colours = new Float32Array(24)
    runs.slice(0, 8).forEach((run, i) => colours.set(run.colour, i * 3))
    gl.uniform3fv(u.uRunColours, colours)
    gl.uniform1f(u.uDrawn, v.drawn)
    gl.uniform1f(u.uSelected, v.selected)
    gl.uniform1f(u.uPulse, v.pulse)
    gl.uniform1f(u.uHeightScale, HEIGHT_SCALE)
    gl.bindVertexArray(resources.terrainVao)
    gl.drawElements(gl.TRIANGLES, resources.indexCount, gl.UNSIGNED_INT, 0)

    u = shared(prop)
    gl.uniform1f(u.uGrow, v.grow)
    if (v.grow > 0.01) {
      for (const item of resources.props) {
        gl.bindVertexArray(item.vao)
        gl.drawArraysInstanced(gl.TRIANGLES, 0, item.vertices, item.count)
      }
    }
    if (v.skiers) {
      const count = moveSkiers(v.time, v.skierRun)
      if (count) {
        gl.uniform1f(u.uGrow, 1)
        gl.bindVertexArray(resources.skiers.vao)
        gl.bindBuffer(gl.ARRAY_BUFFER, resources.skiers.buffer)
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, skierData)
        gl.drawArraysInstanced(gl.TRIANGLES, 0, resources.skiers.vertices, count)
      }
    }

    if (v.snow > 0) {
      u = shared(snow)
      gl.uniform3fv(u.uCentre, v.camera.target)
      gl.uniform1f(u.uTime, v.time)
      gl.uniform1f(u.uPixels, canvas.height * (32 / (v.camera.fov ?? 32)))
      gl.depthMask(false)
      gl.bindVertexArray(resources.snowVao)
      gl.drawArrays(gl.POINTS, 0, Math.round(v.snow * (low ? 500 : 1100)))
      gl.depthMask(true)
    }
    gl.bindVertexArray(null)
  }

  /**
   * Where a spot on the map appears on the canvas, in CSS pixels, for HTML labels.
   * `hidden` is true if the mountain stands in front of it.
   */
  function project(x, z, lift = 0) {
    if (!lastCamera) return null
    const y = field.heightAt(x, z) + lift
    const m = lastCamera.viewProj
    const w = m[3] * x + m[7] * y + m[11] * z + m[15]
    const cx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w
    const cy = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w
    const { eye } = lastCamera
    let hidden = w <= 0
    for (let t = 0.03; t < 0.9 && !hidden; t += 0.02) {
      const px = x + (eye[0] - x) * t
      const pz = z + (eye[2] - z) * t
      if (Math.abs(px) > 1 || Math.abs(pz) > 1) break
      hidden = field.heightAt(px, pz) > y + (eye[1] - y) * t + 0.004
    }
    return {
      x: (cx * 0.5 + 0.5) * box.width,
      y: (0.5 - cy * 0.5) * box.height,
      hidden,
    }
  }

  function dispose() {
    canvas.removeEventListener('webglcontextlost', onLost)
    canvas.removeEventListener('webglcontextrestored', onRestored)
    resources = null
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }

  return { render, resize, project, dispose, paths, heightAt: field.heightAt, liftPoints }
}
