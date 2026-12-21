import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { events, pendingEvents } from '@/data/events.js'
import { loadHeightfield } from '@/terrain/heightfield.js'
import { clamp } from '@/terrain/math.js'
import { layoutRuns } from '@/terrain/resort.js'
import { useReducedMotion } from './useReducedMotion.js'
import { useTerrainMotion } from './useUi.js'

// Connects a <canvas> with the WebGL mountain: loads the engine when the canvas comes close, runs
// the loop only while it is on screen, and lowers the resolution if the device cannot keep up.

const RATIOS = [2, 1.5, 1.15, 0.85]

/** Piste colours as the shader wants them (see --c-blue etc. in main.css). */
export const PISTE_RGB = {
  blue: [0.04, 0.37, 0.78],
  red: [0.88, 0.14, 0.1],
  black: [0.07, 0.08, 0.11],
  yellow: [1, 0.74, 0.04],
}
const DONE_RGB = [0.52, 0.62, 0.74] // the event is over: the run stays on the map, but pale

/** The agenda as runs on the mountain, the same ones for every canvas that shows it. */
export function useRuns(now) {
  const runs = computed(() =>
    layoutRuns(events, pendingEvents, now.value).map((run) => ({
      ...run,
      colour: run.past ? DONE_RGB : PISTE_RGB[run.event.piste],
    })),
  )
  /** Where the club skis: the featured event, otherwise the next one. */
  const mainRun = computed(() =>
    Math.max(
      0,
      runs.value.findIndex((run) => run.event.featured && !run.past),
    ),
  )
  return { runs, mainRun }
}

/**
 * @param canvasRef  template ref of the canvas
 * @param options.runs      `() => [{ path, colour, dashed }]`, read once when the engine loads: the
 *                          real date is only known after mounting
 * @param options.view      `(seconds, delta) => view` – called for every frame
 * @param options.onFrame   called after drawing, e.g. to move HTML labels
 * @param options.margin    how early to load (IntersectionObserver rootMargin)
 */
export function useTerrain(canvasRef, { runs, view, onFrame, margin = '60% 0px' }) {
  /** 'idle' → 'ready' | 'failed' (no WebGL2, or the file did not load) */
  const status = ref('idle')
  /** Too slow even at the lowest resolution: still pictures only. */
  const calm = ref(false)
  const reducedMotion = useReducedMotion()
  const { terrainPaused, terrainCovered } = useTerrainMotion()
  let terrain = null
  let frame = 0
  let visible = false
  let disposed = false
  let loading = false
  let clock = 0
  let last = 0
  let slow = 0
  let ratios = RATIOS
  let quality = 0
  let observers = []

  function draw(delta) {
    terrain.resize(ratios[quality])
    terrain.render(view(clock, delta))
    onFrame?.(terrain)
  }

  function tick(now) {
    frame = requestAnimationFrame(tick)
    // a delta of 0 means «no animation, show the end state»
    const delta = clamp((now - last) / 1000, 0.001, 0.1)
    last = now
    clock += delta
    draw(delta)
    // sustained frames below ~28 fps: one step less resolution (never back up, that would flicker).
    // 30 fps have to do, more is not possible on an iPhone in low power mode.
    const lowest = quality === ratios.length - 1
    slow = delta > (lowest ? 0.07 : 0.036) ? slow + 1 : Math.max(0, slow - 2)
    if (slow > 24) {
      slow = 0
      if (lowest) calm.value = true
      else quality++
    }
  }

  const isStill = () => calm.value || reducedMotion.value || terrainPaused.value

  function update() {
    // hidden or covered: nobody is looking, so the loop just waits and goes on from there
    const run = terrain && visible && !document.hidden && !terrainCovered.value && !isStill()
    if (run && !frame) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    } else if (!run && frame) {
      cancelAnimationFrame(frame)
      frame = 0
    }
    if (terrain && visible && isStill()) draw(0)
  }

  /** Draw once more if the loop is not running (paused, reduced motion, slow device). */
  function invalidate() {
    if (terrain && !frame && visible) requestAnimationFrame(() => terrain && !frame && draw(0))
  }

  async function load() {
    if (loading || terrain) return
    loading = true
    try {
      // both at once: the engine would only ask for the mountain after it has arrived itself
      const [{ createTerrain }] = await Promise.all([
        import('@/terrain/engine.js'),
        loadHeightfield(),
      ])
      if (disposed) return
      const detail =
        window.innerWidth < 700 || (navigator.hardwareConcurrency ?? 8) <= 4 ? 'low' : 'high'
      const canvas = canvasRef.value
      const created = await createTerrain(canvas, runs(), { detail })
      if (disposed) return created?.dispose()
      if (!created) throw new Error('WebGL2 nicht verfügbar')
      terrain = created
      // after the engine's own listener, which sets everything up again
      canvas.addEventListener('webglcontextrestored', invalidate)
      quality = detail === 'low' ? 1 : 0
      // the last step would be visibly blocky on a sharp display
      if (window.devicePixelRatio >= 2) ratios = RATIOS.slice(0, -1)
      status.value = 'ready'
      update()
    } catch (error) {
      status.value = 'failed'
      if (import.meta.env.DEV) console.warn('[terrain]', error)
    }
  }

  onMounted(() => {
    const canvas = canvasRef.value
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        near.disconnect()
        load()
      },
      { rootMargin: margin },
    )
    near.observe(canvas)
    const onScreen = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting
      update()
    })
    onScreen.observe(canvas)
    const resized = new ResizeObserver(invalidate)
    resized.observe(canvas)
    observers = [near, onScreen, resized]
    document.addEventListener('visibilitychange', update)
  })
  watch([calm, reducedMotion, terrainPaused, terrainCovered], update)

  onBeforeUnmount(() => {
    disposed = true
    cancelAnimationFrame(frame)
    for (const observer of observers) observer.disconnect()
    document.removeEventListener('visibilitychange', update)
    terrain?.dispose()
    terrain = null
  })

  return { status, calm, invalidate }
}
