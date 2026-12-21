import { computed, ref, shallowReactive } from 'vue'

// Small app-wide UI state (no store library needed for a site this size).

/* --- Lightbox & Diaabend --------------------------------------------------- */

const lightbox = shallowReactive({ open: false, items: [], index: 0, show: false, origin: null })

export function useLightbox() {
  /**
   * Opens `items` (entries of data/photos.js) at `index`.
   * - `show`: start as «Diaabend», the automatic slide show
   * - `origin(what)`: returns the element that shows an item on the page (or the 'screen' and the
   *   'audience' of the Diaabend), so it can grow out of there and shrink back
   */
  function open(items, index = 0, { show = false, origin = null } = {}) {
    if (!items.length) return
    Object.assign(lightbox, { items, index, show, origin, open: true })
  }
  // Focus goes back on its own: that's what the native <dialog> does.
  function close() {
    lightbox.open = false
  }
  function step(delta) {
    const count = lightbox.items.length
    lightbox.index = (((lightbox.index + delta) % count) + count) % count
  }
  return { lightbox, open, close, step }
}

/* --- Toasts --------------------------------------------------------------- */

const toasts = ref([])
let toastId = 0

export function useToast() {
  /** `lang`: for messages in dialect ('gsw'), so a screen reader knows. */
  function show(message, { icon = '❄', timeout = 4200, lang } = {}) {
    const id = ++toastId
    // The same message again replaces the older one (no stack of identical toasts)
    const others = toasts.value.filter((t) => t.message !== message)
    toasts.value = [...others.slice(-2), { id, message, icon, lang }]
    setTimeout(() => dismiss(id), timeout)
  }
  function dismiss(id) {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }
  return { toasts, show, dismiss }
}

/* --- Snow cannon (page-wide snowfall easter egg) -------------------------- */

const snowing = ref(false)

export function useSnowCannon() {
  return { snowing }
}

/* --- 3D mountain: when it may move ---------------------------------------- */

const terrainPaused = ref(false)
const covers = shallowReactive(new Set())

export function useTerrainMotion() {
  return {
    /** The visitor's own choice (button «Bewegung anhalten»), for every mountain on the page. */
    terrainPaused,
    /** Something opaque and page-wide lies on top, so nobody would see it move. */
    terrainCovered: computed(() => covers.size > 0),
    /** `coverTerrain('menu', true)` while the menu is open, `false` when it closes. */
    coverTerrain(key, on) {
      if (on) covers.add(key)
      else covers.delete(key)
    },
  }
}
