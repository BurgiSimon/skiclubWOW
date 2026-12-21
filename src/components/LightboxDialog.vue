<script setup>
// Photos full screen, in two moods:
//  - browse: the photo as large as it gets, swipe / arrow keys, drag down to put it back
//  - show («Diaabend»): the same photos through a slide projector, one after the other, with the
//    club sitting in front of the screen
// State and API: useLightbox() in composables/useUi.js.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import DiaAudience from './DiaAudience.vue'
import ProjectorDust from './ProjectorDust.vue'
import ResponsiveImage from './ResponsiveImage.vue'
import { useReducedMotion } from '@/composables/useReducedMotion.js'
import { useLightbox, useTerrainMotion } from '@/composables/useUi.js'

const DWELL = 6500 // how long a slide stays
const LAMP = 1300 // the blank screen before the first slide
const IDLE = 2600 // until the controls get out of the way
const GAP = 24 // px between two photos while swiping
const BLANK_RATIO = 1.5 // an empty slide mount

const { lightbox, close } = useLightbox()
const { coverTerrain } = useTerrainMotion()
const reducedMotion = useReducedMotion()

const dialogRef = ref(null)
const roomRef = ref(null)
const stageRef = ref(null)
const closeRef = ref(null)
const playRef = ref(null)
const dwellRef = ref(null)

const shown = ref(false)
const stage = ref({ width: 0, height: 0, top: 0, pad: 0, scale: 1 })
const canFullscreen = ref(false)
const fullscreen = ref(false)

const total = computed(() => lightbox.items.length)
const mod = (n) => ((n % total.value) + total.value) % total.value

// `pos` counts on beyond both ends, so going round never runs backwards; photo = pos mod total
const pos = ref(0)
const previousPos = ref(0)
const index = computed(() => (total.value ? mod(pos.value) : 0))
const item = computed(() => lightbox.items[index.value])

const slides = computed(() => {
  const wanted = total.value > 1 ? [pos.value - 1, pos.value, pos.value + 1] : [pos.value]
  // the photo that is just leaving stays until the next step
  return [...new Set([previousPos.value, ...wanted])]
    .sort((a, b) => a - b)
    .map((p) => ({ pos: p, item: lightbox.items[mod(p)] }))
})

watch(index, (value) => {
  if (shown.value) lightbox.index = value
})
watch(shown, (on) => coverTerrain('lightbox', on))

/* --- Sizes ---------------------------------------------------------------- */

const ratioOf = ({ picture }) => picture.img.w / picture.img.h

function widthOf(ratio) {
  const { width, height, pad } = stage.value
  return Math.min(width - 2 * pad, height * ratio)
}

const sizesFor = (photo) => `${Math.ceil(widthOf(ratioOf(photo)))}px`

/** The light between projector (bottom, in the middle) and the four corners of the slide */
const beamStyle = computed(() => {
  const { width, height, top } = stage.value
  const ratio = isBlank.value ? BLANK_RATIO : ratioOf(item.value)
  const w = widthOf(ratio) * stage.value.scale * 0.985 // stays inside the tilted frame
  const h = w / ratio
  const middle = top + height * 0.485
  const [x1, x2] = [(width - w) / 2, (width + w) / 2].map((n) => `${n.toFixed(1)}px`)
  const [y1, y2] = [middle - h / 2, middle + h / 2].map((n) => `${n.toFixed(1)}px`)
  return {
    '--slide-bottom': y2,
    clipPath: `polygon(48% 100%, ${x1} ${y2}, ${x1} ${y1}, ${x2} ${y1}, ${x2} ${y2}, 52% 100%)`,
  }
})

function measure() {
  const el = stageRef.value
  if (!el) return
  const css = getComputedStyle(el)
  stage.value = {
    width: el.clientWidth,
    height: el.clientHeight,
    top: el.offsetTop,
    pad: parseFloat(css.getPropertyValue('--pad')) || 0,
    scale: parseFloat(css.getPropertyValue('--show-scale')) || 1,
  }
}

const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
watch(stageRef, (el, old) => {
  if (old) resizeObserver.unobserve(old)
  if (el) resizeObserver.observe(el)
})

/** The variant already on screen in the gallery stands in until the large one has loaded */
function previewFor(photo) {
  const img = lightbox.origin?.(photo)?.querySelector('img')
  return img?.complete && img.naturalWidth ? img.currentSrc : ''
}

/* --- Open and close: the photo grows out of the page and shrinks back ------ */

const isBlank = computed(() => show.value && phase.value !== 'slide')
const frameEl = () => stageRef.value?.querySelector('.slide.is-current .frame')

/** Is at least this share of the element's height inside the window? */
function onScreen(el, share = 0.25) {
  if (!el?.getClientRects().length) return false
  const { top, bottom, height } = el.getBoundingClientRect()
  return top < window.innerHeight - height * share && bottom > height * share
}

/**
 * Runs `update` as a view transition. `before()` and `after()` return the elements that belong
 * together as { photo, audience }: what is there on both sides travels, the rest fades.
 */
async function morph(before, update, after) {
  if (reducedMotion.value || !document.startViewTransition || document.hidden) {
    await update()
    return
  }
  const named = []
  const name = (elements) => {
    for (const [key, el] of Object.entries(elements)) {
      if (!el) continue
      el.style.viewTransitionName = `dia-${key}`
      named.push(el)
    }
  }
  const unname = () => named.splice(0).forEach((el) => (el.style.viewTransitionName = ''))

  name(before())
  const transition = document.startViewTransition(async () => {
    unname()
    await update()
    name(after())
  })
  transition.ready.catch(() => {}) // skipped, e.g. because the window was resized: nothing lost
  await transition.finished.catch(() => {})
  unname()
}

const inDialog = () => ({
  photo: frameEl(),
  audience: roomRef.value?.querySelector('.room__audience'),
})

/** The same things on the page, as far as they can be seen right now */
function onPage(what) {
  const visible = (key) => {
    const el = lightbox.origin?.(key)
    return onScreen(el) ? el : null
  }
  return { photo: visible(what), audience: show.value ? visible('audience') : null }
}

async function present() {
  pos.value = previousPos.value = aim = lightbox.index
  round.value = 0
  show.value = lightbox.show
  phase.value = lightbox.show ? 'lamp' : 'slide'
  playing.value = lightbox.show

  const preview = lightbox.show ? '' : previewFor(item.value)
  await morph(
    () => onPage(lightbox.show ? 'screen' : item.value),
    async () => {
      shown.value = true
      await nextTick()
      dialogRef.value.showModal()
      document.documentElement.classList.add('is-lightbox-open')
      measure()
      await nextTick()
      ;(show.value ? playRef : closeRef).value?.focus()
      if (preview) await decoded(preview)
    },
    inDialog,
  )
  // it may have been closed again while it was still opening
  if (lightbox.open && shown.value && show.value) startShow()
}

function decoded(src) {
  const img = new Image()
  img.src = src
  return Promise.race([img.decode().catch(() => {}), wait(300)])
}

async function dismiss() {
  if (!shown.value) return
  stopShow()
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => {})
  const what = isBlank.value ? 'screen' : item.value
  // After browsing, the page follows to the photo last seen. The slide show leaves it alone, unless
  // the phone was turned in the meantime and the page now shows another section.
  const target = lightbox.origin?.(lightbox.show ? 'screen' : what)
  const share = lightbox.show ? 0.25 : 0.7
  await morph(
    inDialog,
    () => {
      dialogRef.value?.close() // hands focus back to where it was
      shown.value = false
      document.documentElement.classList.remove('is-lightbox-open')
      dragY.value = dragX.value = 0
      if (!target) return
      if (!onScreen(target, share)) target.scrollIntoView({ block: 'center', behavior: 'instant' })
      target.closest('button')?.focus({ preventScroll: true })
    },
    () => onPage(what),
  )
  // whatever was started or still loading while it closed
  if (!lightbox.open) stopShow()
}

watch(
  () => lightbox.open,
  (open) => (open ? present() : dismiss()),
)

/* --- Going through the photos ---------------------------------------------- */

let aim = 0 // where quick successive steps are heading

function go(delta) {
  if (show.value) return clack(delta)
  if (total.value < 2) return
  previousPos.value = pos.value
  pos.value = aim = pos.value + delta
}

function goTo(target) {
  const delta = target - index.value
  if (delta) go(delta)
}

function onKeydown(event) {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  wake()
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
  if (step) go(step)
  else if (event.key === 'Home') goTo(0)
  else if (event.key === 'End') goTo(total.value - 1)
  else if (event.key === ' ' && !event.target.closest('button, a')) togglePlay()
  else return
  event.preventDefault()
}

/* --- Swiping: the photo sticks to the finger -------------------------------- */

const dragX = ref(0)
const dragY = ref(0)
const dragging = ref(false)
const zoomed = ref(false)
let drag = null
let dragged = false // swallows the click that follows a drag

const trackStyle = computed(() => ({
  transform: `translate3d(calc(${-pos.value} * (100cqw + ${GAP}px) + ${show.value ? 0 : dragX.value}px), 0, 0)`,
}))
const frameStyle = computed(() => {
  const pull = Math.max(0, dragY.value) / (stage.value.height || 1)
  const x = show.value ? dragX.value : 0
  return { transform: `translate3d(${x}px, ${dragY.value}px, 0) scale(${1 - pull * 0.35})` }
})
const roomStyle = computed(() => ({
  '--dim': 1 - Math.min(0.85, (Math.max(0, dragY.value) / (stage.value.height || 1)) * 1.1),
}))

/** Resistance beyond the end of the road */
function rubber(distance, size) {
  return Math.sign(distance) * size * (1 - 1 / ((Math.abs(distance) * 0.55) / size + 1))
}

function onPointerDown(event) {
  wake()
  dragged = false
  if (event.button || !event.isPrimary || zoomed.value || event.target.closest('button, a')) return
  // a photo that is still sliding can be caught
  const track = stageRef.value.querySelector('.track')
  const at = new DOMMatrix(getComputedStyle(track).transform).m41
  const offset = show.value ? 0 : at + pos.value * (stage.value.width + GAP)
  drag = {
    id: event.pointerId,
    x: event.clientX - offset,
    y: event.clientY,
    axis: '',
    trail: [{ x: offset, y: 0, t: event.timeStamp }],
  }
  if (Math.abs(offset) > 2) {
    drag.axis = 'x'
    dragX.value = offset
    dragging.value = true
  }
}

function onPointerMove(event) {
  wake()
  if (!drag || event.pointerId !== drag.id) return
  const dx = event.clientX - drag.x
  const dy = event.clientY - drag.y
  if (!drag.axis) {
    if (Math.hypot(dx, dy) < 8) return
    drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    dragging.value = true
  }
  if (!dragged) {
    dragged = true
    roomRef.value.setPointerCapture(event.pointerId)
  }
  const { width, height } = stage.value
  if (drag.axis === 'x') {
    dragX.value = total.value < 2 || show.value ? rubber(dx, width / 3) : dx
  } else {
    dragY.value = dy > 0 ? dy : rubber(dy, height / 4)
  }
  drag.trail.push({ x: dx, y: dy, t: event.timeStamp })
}

function onPointerEnd(event) {
  if (!drag || event.pointerId !== drag.id) return
  const { axis, trail } = drag
  drag = null
  dragging.value = false
  // speed in px per ms over the last moments; a finger that rested before letting go doesn't throw
  const end = trail[trail.length - 1]
  const first = trail.find((point) => end.t - point.t < 100)
  const rested = event.timeStamp - end.t > 80
  const speed = (key) => (rested || first === end ? 0 : (end[key] - first[key]) / (end.t - first.t))
  const { width, height } = stage.value

  if (event.type === 'pointercancel') {
    // the browser took over (pinch, system gesture): back to where it was
  } else if (axis === 'y') {
    if (end.y > height * 0.2 || (end.y > 30 && speed('y') > 0.45)) return close()
  } else if (axis === 'x') {
    const far = Math.abs(end.x) > Math.min(width * 0.25, 220)
    const thrown = Math.abs(speed('x')) > 0.35 && speed('x') * end.x > 0
    if (far || thrown) go(end.x < 0 ? 1 : -1)
  }
  dragX.value = dragY.value = 0
}

/** Next to the photo is out */
function onRoomClick(event) {
  if (dragged || show.value || event.target.closest('.frame, .caption, button')) return
  close()
}

function onViewport() {
  zoomed.value = window.visualViewport.scale > 1.02
}

/* --- Diaabend --------------------------------------------------------------- */

const show = ref(false)
const playing = ref(false)
const phase = ref('slide') // 'lamp' (blank, warming up) → 'slide' → 'end' (blank again)
const dark = ref(false) // the moment between two slides
const idle = ref(false)
const round = ref(0)
const loud = ref(false)
let audio = null
let sound = null
let run = 0 // the latest clack wins
let dwell = null
let idleTimer = 0
let wakeLock = null
let asking = false

const playLabel = computed(() => {
  if (!show.value) return 'Diaabend starten'
  if (phase.value === 'end') return 'Diaabend nochmals starten'
  return playing.value ? 'Pause' : 'Weiter'
})

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const gateEl = () => stageRef.value?.querySelector('.slide.is-current .gate')

function startShow() {
  show.value = playing.value = true
  previousPos.value = pos.value
  sound?.fan(loud.value)
  wake()
  if (phase.value === 'lamp') startDwell(LAMP)
  else startDwell()
}

function stopShow() {
  run++
  dwell?.cancel()
  dwell = null
  clearTimeout(idleTimer)
  idle.value = playing.value = dark.value = false
  sound?.fan(false)
}

/** The clock of the show is an animation (the lit slide in the tray): pausing comes for free */
function startDwell(duration = DWELL) {
  dwell?.cancel()
  if (!dwellRef.value) return
  const still = reducedMotion.value || phase.value !== 'slide'
  dwell = dwellRef.value.animate(
    { transform: still ? ['none', 'none'] : ['scaleY(0)', 'none'] },
    { duration, fill: 'both' },
  )
  dwell.onfinish = () => clack(1)
  if (!playing.value) dwell.pause()
}

function togglePlay() {
  wake()
  if (!show.value) {
    startShow()
  } else if (phase.value === 'end') {
    replay()
  } else {
    playing.value = !playing.value
    if (playing.value) dwell?.play()
    else dwell?.pause()
  }
}

function replay() {
  playing.value = true
  aim = (Math.floor(pos.value / total.value) + 1) * total.value
  playRef.value?.focus() // the button that was just pressed is about to disappear
  clack(0)
}

/** Next slide: the old one drops out, darkness, the new one falls into the light and finds focus */
async function clack(delta) {
  const from = phase.value
  if (from === 'end' && delta > 0) return
  const id = ++run
  let next = 'slide'
  if (from === 'slide') {
    aim += delta
    // the show is over after the last photo; only the arrows of the lightbox go round and round
    const reel = (position) => Math.floor(position / total.value)
    if (delta > 0 && reel(aim) > reel(pos.value)) next = 'end'
  } else if (delta < 0) {
    // back from a blank screen: before the first photo is the last one, after the last is itself
    aim = from === 'end' ? pos.value : pos.value - 1
  }
  dwell?.pause()

  if (next === 'slide') await loaded(aim)
  if (id !== run) return
  const direction = delta < 0 ? -1 : 1
  let out = null
  if (loud.value) sound?.clack()
  if (!reducedMotion.value) {
    dark.value = true
    out = gateEl()?.animate(
      { transform: ['none', `translateY(${direction * 46}%)`], opacity: [1, 0] },
      { duration: 130, easing: 'ease-in', fill: 'forwards' },
    )
    await wait(230)
    if (id !== run) return out?.cancel()
  }

  phase.value = next
  if (next === 'slide') {
    previousPos.value = pos.value
    pos.value = aim
  } else {
    aim = pos.value
    playing.value = idle.value = false
  }
  round.value++
  dark.value = false
  await nextTick()
  out?.cancel()
  if (!reducedMotion.value) {
    gateEl()?.animate(
      [
        { transform: `translateY(${direction * -38}%)`, opacity: 0, filter: 'blur(7px)' },
        { transform: 'none', opacity: 1, filter: 'blur(5px)', offset: 0.24 },
        { transform: `translateY(${direction * -1.2}%)`, filter: 'blur(5px)', offset: 0.34 },
        { transform: 'none', filter: 'blur(4px)', offset: 0.44 },
        { transform: 'none', opacity: 1, filter: 'blur(0)' },
      ],
      { duration: 720, easing: 'ease-out' },
    )
  }
  if (next === 'slide') startDwell()
}

/** No slide goes in before it has arrived – but nobody waits forever for a bad connection */
async function loaded(position) {
  const img = stageRef.value?.querySelector(`[data-pos="${position}"] img`)
  if (!img || (img.complete && img.naturalWidth)) return
  await Promise.race([
    new Promise((resolve) => {
      img.addEventListener('load', resolve, { once: true })
      img.addEventListener('error', resolve, { once: true })
    }),
    wait(3000),
  ])
}

function wake() {
  idle.value = false
  clearTimeout(idleTimer)
  if (show.value) idleTimer = setTimeout(() => (idle.value = playing.value), IDLE)
}

// Phones shouldn't go dark in the middle of the show. The browser takes the lock away when the tab
// goes to the background, so it is asked again when the tab comes back.
async function keepAwake() {
  if (playing.value && !document.hidden && !asking && (wakeLock?.released ?? true)) {
    asking = true
    wakeLock = await navigator.wakeLock?.request('screen').catch(() => null)
    asking = false
  }
  // also when the show has stopped while we were waiting for the lock
  if (!playing.value) wakeLock?.release().catch(() => {})
}
watch(playing, keepAwake)

async function toggleSound() {
  wake()
  loud.value = !loud.value
  if (loud.value && !sound) {
    try {
      // before anything is loaded: iPhones only let a page make noise from within the tap itself
      audio ??= new AudioContext()
      audio.resume()
      const { createProjectorSound } = await import('@/utils/projectorSound.js')
      sound ??= createProjectorSound(audio)
    } catch {
      audio?.suspend()
      loud.value = false
      return
    }
  }
  const on = loud.value && lightbox.open // or was it closed while the sound was loading?
  sound?.fan(on)
  if (on) sound?.clack()
}

function toggleFullscreen() {
  wake()
  if (document.fullscreenElement) document.exitFullscreen()
  else roomRef.value.requestFullscreen().catch(() => {})
}

function onFullscreen() {
  fullscreen.value = Boolean(document.fullscreenElement)
}

onMounted(() => {
  canFullscreen.value = Boolean(document.fullscreenEnabled)
  document.addEventListener('fullscreenchange', onFullscreen)
  document.addEventListener('visibilitychange', keepAwake)
  window.visualViewport?.addEventListener('resize', onViewport)
  // loaded by the very click that opens it
  if (lightbox.open) present()
})

onBeforeUnmount(() => {
  stopShow()
  sound?.stop()
  resizeObserver?.disconnect()
  document.removeEventListener('fullscreenchange', onFullscreen)
  document.removeEventListener('visibilitychange', keepAwake)
  window.visualViewport?.removeEventListener('resize', onViewport)
  document.documentElement.classList.remove('is-lightbox-open')
  coverTerrain('lightbox', false)
})
</script>

<template>
  <dialog
    ref="dialogRef"
    class="lightbox"
    aria-label="Fotogalerie"
    @cancel.prevent="close"
    @close="close"
    @keydown="onKeydown"
  >
    <div
      v-if="shown && item"
      ref="roomRef"
      class="room"
      tabindex="-1"
      :class="{
        'is-show': show,
        'is-paused': !playing,
        'is-dark': dark,
        'is-idle': idle,
        'is-dragging': dragging,
        'is-zoomed': zoomed,
      }"
      :style="roomStyle"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerEnd"
      @pointercancel="onPointerEnd"
      @dragstart.prevent
      @click="onRoomClick"
    >
      <div class="room__walls"></div>
      <!-- the photo's colours on the wall around it -->
      <div
        :key="isBlank ? phase : item.file"
        class="room__spill"
        :class="{ 'is-lamp': isBlank }"
        :style="isBlank ? null : { backgroundImage: `url(${item.placeholder})` }"
      ></div>

      <div class="bar bar--status">
        <span class="count">{{ index + 1 }}&#8201;/&#8201;{{ total }}</span>
        <span class="ticks" aria-hidden="true" :style="{ '--total': total }">
          <span v-for="photo in lightbox.items" :key="photo.file" class="tick"></span>
          <span class="tick tick--now" :style="{ '--i': index }"><i ref="dwellRef"></i></span>
        </span>
      </div>

      <div ref="stageRef" class="stage">
        <div v-if="stage.width" class="track" :style="trackStyle">
          <div
            v-for="slide in slides"
            :key="slide.pos"
            class="slide"
            :class="{ 'is-current': slide.pos === pos && !isBlank }"
            :data-pos="slide.pos"
            :style="{ '--pos': slide.pos, '--ratio': ratioOf(slide.item) }"
            :inert="slide.pos !== pos || isBlank"
          >
            <div class="frame" :style="slide.pos === pos ? frameStyle : null">
              <div class="gate" :style="{ '--focus': slide.item.focus }">
                <ResponsiveImage
                  :image="slide.item"
                  :alt="slide.item.alt"
                  :sizes="sizesFor(slide.item)"
                  :preview="previewFor(slide.item)"
                  loading="eager"
                />
              </div>
            </div>
          </div>
          <div
            v-if="isBlank"
            class="slide slide--blank is-current"
            :style="{ '--pos': pos, '--ratio': BLANK_RATIO }"
          >
            <div class="frame" :style="frameStyle">
              <div class="gate">
                <div v-if="phase === 'end'" class="end">
                  <p class="end__title display">Fertig luschtig.</p>
                  <button type="button" class="btn btn--red" @click="replay">
                    Nochmals zeigen
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <template v-if="show">
        <div class="beam" aria-hidden="true" :style="beamStyle">
          <ProjectorDust :running="playing" />
        </div>
        <DiaAudience
          class="room__audience"
          :class="{ 'is-arriving': !lightbox.show }"
          :swaying="playing"
          :round="round"
        />
      </template>

      <div class="foot">
        <p v-if="!isBlank" :key="item.file" class="caption hand">{{ item.caption }}</p>
        <template v-if="total > 1">
          <button type="button" class="ctrl ctrl--prev" @click="go(-1)">
            <AppIcon name="chevron-left" />
            <span class="visually-hidden">Vorheriges Foto</span>
          </button>
          <button type="button" class="ctrl ctrl--next" @click="go(1)">
            <AppIcon name="chevron-right" />
            <span class="visually-hidden">Nächstes Foto</span>
          </button>
        </template>
      </div>

      <div class="bar bar--controls">
        <template v-if="show">
          <button
            type="button"
            class="ctrl"
            :aria-pressed="loud ? 'true' : 'false'"
            @click="toggleSound"
          >
            <svg class="app-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
              <path v-if="loud" d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />
              <path v-else d="M15.5 9.5l5 5M20.5 9.5l-5 5" />
            </svg>
            <span class="visually-hidden">Projektor-Ton</span>
          </button>
          <button v-if="canFullscreen" type="button" class="ctrl" @click="toggleFullscreen">
            <svg class="app-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path
                v-if="fullscreen"
                d="M9.5 4v5.5H4M14.5 4v5.5H20M9.5 20v-5.5H4M14.5 20v-5.5H20"
              />
              <path v-else d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
            </svg>
            <span class="visually-hidden">{{ fullscreen ? 'Vollbild beenden' : 'Vollbild' }}</span>
          </button>
        </template>
        <button
          v-if="total > 1"
          ref="playRef"
          type="button"
          class="ctrl"
          :class="{ 'ctrl--wide': !show }"
          @click="togglePlay"
        >
          <AppIcon :name="playing ? 'pause' : 'play'" />
          <span :class="show ? 'visually-hidden' : 'ctrl__text'">{{ playLabel }}</span>
        </button>
        <button ref="closeRef" type="button" class="ctrl" @click="close">
          <AppIcon name="close" />
          <span class="visually-hidden">Schliessen</span>
        </button>
      </div>

      <!-- quiet while the show runs by itself -->
      <p class="visually-hidden" :aria-live="playing ? 'off' : 'polite'" aria-atomic="true">
        <template v-if="phase === 'end'">Ende vom Diaabend.</template>
        <template v-else>Foto {{ index + 1 }} von {{ total }}: {{ item.alt }}</template>
      </p>
    </div>
  </dialog>
</template>

<style scoped>
.lightbox {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  color: #fff;
  overflow: hidden;
  overscroll-behavior: contain;
}

.lightbox::backdrop {
  background: none;
}

.lightbox :focus-visible {
  outline-color: #fff;
}

.room {
  --lamp: #fff4de;
  --night: #040a1a;
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  overflow: hidden;
  user-select: none;
  /* pinching stays possible, everything else is ours */
  touch-action: pinch-zoom;
}

.room.is-zoomed {
  touch-action: auto;
}

/* focusable only so that arrow keys keep working after a click on the photo */
.room:focus {
  outline: none;
}

.room__walls {
  position: absolute;
  inset: 0;
  background: #070f24;
  opacity: var(--dim);
  transition: background-color 0.9s ease;
}

.is-show .room__walls {
  background: var(--night);
}

/* out-of-focus light on the wall; the picture is only 24 px wide, so the blur costs nothing more */
.room__spill {
  position: absolute;
  inset: -12% -4%;
  background-size: 100% 100%;
  filter: blur(60px) saturate(1.2);
  mask-image: radial-gradient(closest-side, #000 30%, rgb(0 0 0 / 0.45) 68%, transparent);
  opacity: calc(0.42 * var(--dim));
  transition: opacity 0.25s;
  animation: spill 0.5s ease backwards;
}

.room__spill.is-lamp {
  background: rgb(255 214 178 / 0.62);
}

.is-show .room__spill {
  opacity: 0.62;
}

.is-dark .room__spill {
  opacity: 0.04;
  transition-duration: 0.09s;
}

@keyframes spill {
  from {
    opacity: 0;
  }
}

/* --- Stage ----------------------------------------------------------------- */

.stage {
  --pad: 88px;
  --show-scale: 0.87;
  position: relative;
  margin-top: 1.1rem;
  container-type: size;
  transition: transform 1s cubic-bezier(0.3, 0.7, 0.2, 1);
}

/* the projector stands low and not quite in the middle */
.is-show .stage {
  transform: perspective(1500px) translateY(-1.5%) rotateX(4deg) rotateY(-2.2deg)
    scale(var(--show-scale));
}

.track {
  position: absolute;
  inset: 0;
  transition: transform 0.42s cubic-bezier(0.2, 0.75, 0.25, 1);
}

.is-dragging .track,
.is-show .track {
  transition: none;
}

.slide {
  position: absolute;
  top: 0;
  left: calc(var(--pos) * (100cqw + 24px));
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
}

.is-show .slide:not(.is-current) {
  visibility: hidden;
}

.frame {
  width: min(100cqw - 2 * var(--pad), 100cqh * var(--ratio));
  aspect-ratio: var(--ratio);
  cursor: grab;
  transition: transform 0.35s var(--ease-out);
}

.is-dragging .frame {
  cursor: grabbing;
  transition: none;
}

.gate {
  outline: 1px solid transparent; /* smooth edges under the perspective transform */
  --rimg-bg: #101c3d;
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

/* Falloff towards the corners and the warm lamp */
.gate::after {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(
    75% 80% at 50% 48%,
    rgb(255 220 160 / 0.07),
    rgb(160 110 50 / 0.07) 45%,
    rgb(50 28 10 / 0.18) 74%,
    rgb(14 7 2 / 0.55)
  );
  opacity: 0;
  transition: opacity 0.9s;
  pointer-events: none;
}

.is-show .gate::after {
  opacity: 1;
}

.is-show .is-current .gate :deep(img) {
  animation: ken-burns 9s linear both;
  transform-origin: var(--focus, 50% 50%);
}

.is-show.is-paused .is-current .gate :deep(img) {
  animation-play-state: paused;
}

.is-show .slide:nth-child(even) .gate :deep(img) {
  animation-direction: reverse;
}

@keyframes ken-burns {
  to {
    transform: scale(1.09);
  }
}

.slide--blank .gate {
  display: grid;
  place-items: center;
  background: var(--lamp);
}

.end {
  position: relative;
  z-index: 1;
  display: grid;
  justify-items: center;
  gap: clamp(0.8rem, 3cqw, 1.8rem);
  padding: 1rem;
  color: var(--c-night);
  text-align: center;
}

/* the dialog's white ring would be invisible on the lit screen */
.lightbox .end :focus-visible {
  outline-color: var(--c-ink);
}

.end__title {
  font-size: clamp(1.7rem, min(8.4cqw, 13cqh), 6rem);
}

/* --- Beam and audience ------------------------------------------------------ */

.beam {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    to top,
    rgb(255 236 200 / 0.26),
    rgb(255 236 200 / 0.06) calc(100% - var(--slide-bottom)),
    rgb(255 236 200 / 0.03)
  );
  pointer-events: none;
  transition: opacity 0.12s;
  animation: spill 1.2s ease backwards;
}

.is-dark .beam {
  opacity: 0;
}

.room__audience {
  position: absolute;
  inset: auto 0 0;
  color: #01040c;
}

/* The show was started from here: everybody comes in. (From the page they come along.) */
.room__audience.is-arriving {
  animation: take-seats 1.1s cubic-bezier(0.2, 0.9, 0.3, 1.1) 0.25s backwards;
}

@keyframes take-seats {
  from {
    transform: translateY(105%);
  }
}

/* --- Caption and controls ---------------------------------------------------- */

.foot {
  display: grid;
  place-items: center;
  min-height: 4.9rem;
  padding: 0.5rem 1.25rem max(0.8rem, env(safe-area-inset-bottom));
  opacity: var(--dim);
}

.caption {
  position: relative;
  max-width: calc(100% - 25rem);
  font-size: clamp(1.4rem, 2.2vw, 2.1rem);
  text-align: center;
  text-wrap: balance;
}

/* written, not faded in */
.is-show .caption {
  text-shadow: 0 1px 10px #01040c;
  animation: write 0.8s linear 0.45s backwards;
}

/* main.css shortens animations but keeps their delays: here everything is simply there */
@media (prefers-reduced-motion: reduce) {
  .is-show .caption,
  .room__audience.is-arriving {
    animation: none;
  }
}

@keyframes write {
  from {
    clip-path: inset(-10% 100% -10% 0);
  }

  to {
    clip-path: inset(-10% 0 -10% 0);
  }
}

.bar {
  position: absolute;
  top: max(0.9rem, env(safe-area-inset-top));
  display: flex;
  align-items: center;
  gap: 0.5rem;
  opacity: var(--dim);
}

.bar--status {
  left: max(1.25rem, env(safe-area-inset-left));
  flex-direction: column;
  align-items: flex-start;
  gap: 0.55rem;
  min-height: 48px;
  justify-content: center;
}

.bar--controls {
  right: max(0.9rem, env(safe-area-inset-right));
}

.count {
  font-size: 1.05rem;
  font-weight: 800;
  font-stretch: 112%;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

/* the tray: one edge per slide, the lit one is in the projector */
.ticks {
  position: relative;
  display: grid;
  grid-template-columns: repeat(var(--total), minmax(0, 9px));
  height: 16px;
}

.tick {
  width: 5px;
  max-width: 70%;
  height: 11px;
  margin-top: 5px;
  background: rgb(255 255 255 / 0.32);
}

.tick--now {
  position: absolute;
  left: 0;
  width: 5px;
  height: 16px;
  margin: 0;
  background: rgb(255 244 222 / 0.45);
  transform: translateX(calc(var(--i) * 9px));
  transition: transform 0.3s var(--ease-out);
}

.tick--now i {
  display: block;
  height: 100%;
  background: var(--lamp);
  transform-origin: bottom;
}

.ctrl {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  min-width: 48px;
  height: 48px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-sign);
  background: rgb(24 41 86 / 0.92);
  color: #fff;
  font-weight: 700;
  font-size: 0.95rem;
  transition:
    background-color 0.2s,
    color 0.2s;
}

.ctrl--wide {
  padding-inline: 0.9rem 1.05rem;
}

.ctrl .app-icon {
  width: 24px;
  height: 24px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.ctrl--wide .app-icon {
  width: 18px;
  height: 18px;
}

.ctrl[aria-pressed='true'] {
  background: var(--lamp);
  color: var(--c-night);
}

@media (hover: hover) {
  .ctrl:hover {
    background: #fff;
    color: var(--c-night);
  }
}

.ctrl--prev,
.ctrl--next {
  position: absolute;
  top: calc(50% - 32px);
  width: 56px;
  height: 64px;
}

.ctrl--prev {
  left: 16px;
}

.ctrl--next {
  right: 16px;
}

/* out of the photo's way: bottom right, next to the caption */
.ctrl--wide {
  position: fixed;
  right: 16px;
  bottom: 15px;
}

/* While the show runs by itself, everything but the caption leaves the room */
.is-show .bar,
.is-show .ctrl {
  transition:
    opacity 0.5s,
    background-color 0.2s,
    color 0.2s;
}

.is-idle {
  cursor: none;
}

.is-idle .bar:not(:has(:focus-visible)),
.is-idle .ctrl--prev:not(:focus-visible),
.is-idle .ctrl--next:not(:focus-visible) {
  opacity: 0;
  pointer-events: none; /* a tap wakes them up first */
}

/* --- Small screens ------------------------------------------------------------ */

/* Upright: the photo from edge to edge, the buttons next to the caption */
@media (max-width: 559px),
  (max-width: 760px) and (min-height: 501px),
  (max-width: 1100px) and (orientation: portrait) {
  .stage {
    --pad: 0px;
    --show-scale: 0.94;
    margin-top: calc(max(0.9rem, env(safe-area-inset-top)) + 56px);
  }

  .is-show .stage {
    transform: perspective(900px) translateY(-1.5%) rotateX(4deg) rotateY(-2.2deg)
      scale(var(--show-scale));
  }

  .foot {
    grid-template-columns: 48px 1fr 48px;
    gap: 0.6rem;
    min-height: 6.6rem;
    padding-inline: 0.75rem;
  }

  .caption {
    grid-area: 1 / 2;
    max-width: none;
  }

  .ctrl--wide {
    position: static;
  }

  .ctrl--prev,
  .ctrl--next {
    position: relative;
    inset: auto;
    grid-row: 1;
    width: 48px;
    height: 48px;
  }

  .ctrl--prev {
    grid-column: 1;
  }

  .ctrl--next {
    grid-column: 3;
  }

  .bar--status {
    left: 0.9rem;
  }

  .ticks {
    grid-template-columns: repeat(var(--total), minmax(0, 7px));
  }

  .tick {
    width: 4px;
  }

  .tick--now {
    width: 4px;
    transform: translateX(calc(var(--i) * 7px));
  }

  .room__audience {
    min-height: clamp(8rem, 24vh, 14rem);
  }
}

/* Phones on their side: the photo gets the full height, everything else the gutters */
@media (max-height: 500px) and (min-width: 560px) {
  .room {
    grid-template-rows: minmax(0, 1fr);
  }

  .stage {
    --pad: 132px;
    margin-top: 0;
  }

  .foot {
    position: absolute;
    left: max(0.9rem, env(safe-area-inset-left));
    bottom: 0.9rem;
    display: block;
    justify-items: start;
    width: 118px;
    min-height: 0;
    padding: 0;
  }

  .caption {
    max-width: none;
    font-size: 1.05rem;
    text-align: left;
    text-wrap: wrap;
    /* narrower than some of the words */
    hyphens: auto;
    hyphenate-limit-chars: 12;
    overflow-wrap: anywhere;
  }

  .bar--controls {
    flex-wrap: wrap;
    justify-content: flex-end;
    width: 104px;
  }

  .ctrl--wide .ctrl__text {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  .ctrl--wide {
    position: static;
    padding: 0;
  }

  .ctrl--prev,
  .ctrl--next {
    position: fixed;
    inset: auto;
    bottom: 0.9rem;
    width: 48px;
    height: 48px;
  }

  .ctrl--prev {
    right: calc(max(0.9rem, env(safe-area-inset-right)) + 56px);
  }

  .ctrl--next {
    right: max(0.9rem, env(safe-area-inset-right));
  }
}
</style>

<style>
html.is-lightbox-open {
  overflow: hidden;
}

/* The photo on its way between page and dialog: old and new crop differ, the box decides */
::view-transition-group(dia-photo),
::view-transition-group(dia-audience) {
  animation-duration: 0.45s;
  animation-timing-function: cubic-bezier(0.25, 0.8, 0.25, 1);
}

::view-transition-old(dia-photo),
::view-transition-new(dia-photo),
::view-transition-old(dia-audience),
::view-transition-new(dia-audience) {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

::view-transition-old(dia-photo),
::view-transition-new(dia-photo) {
  overflow: clip;
}

::view-transition-old(dia-audience),
::view-transition-new(dia-audience) {
  object-position: bottom;
}
</style>
