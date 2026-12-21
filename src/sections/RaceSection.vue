<script setup>
// «Talabfahrt»: the only race of a club that does not race. The slope below the headline shows the
// game playing itself; pressing start opens it over the whole window. The game (src/game/engine.js)
// is loaded when the section comes near the viewport.
import { nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { useNow } from '@/composables/useNow.js'
import { useReducedMotion } from '@/composables/useReducedMotion.js'
import { useToast } from '@/composables/useUi.js'
import { PISTES } from '@/data/events.js'
import RaceSky from '@/game/RaceSky.vue'
import RaceStill from '@/game/RaceStill.vue'
import ResultPass from '@/game/ResultPass.vue'
import {
  formatPoints,
  formatTime,
  rankFor,
  readBest,
  readSoundPreference,
  saveBest,
  saveSoundPreference,
  shareText,
  toKmh,
} from '@/game/results.js'
import { toISODate } from '@/utils/date.js'
import { lit } from '@/utils/led.js'

// In the order in which they stand in the snow below the slope
const LEGEND = [
  { sprite: 'can', label: 'Dose aus dem Brunnentrog', value: '+10' },
  { sprite: 'beer', label: 'Fürobebier', value: '+60' },
  { sprite: 'gatered', label: 'Tor, rot oder blau', value: '+30' },
  { sprite: 'gnome1', label: 'Zwerg, knapp passiert', value: '+40' },
  { sprite: 'rampshovelled', label: 'Schanze, pro Sekunde Luft', value: '+150' },
  { sprite: 'carright', label: 'Halber Skilift: hinten einsteigen', value: '+300' },
  { sprite: 'beanie', label: 'Mütze (eine NEUE)', value: '1 Sturz gratis' },
]

const SIGNS = {
  blue: 'Zum Iifahre.',
  red: 'Achtung, Zwerge.',
  black: 'Jetz wird’s ärnscht.',
  yellow: 'Chestehouz: kei Lift, aber Lampe.',
}

const now = useNow()
const reducedMotion = useReducedMotion()
const { show } = useToast()

const slotRef = ref(null)
const stageRef = ref(null)
const canvasRef = ref(null)
const startRef = ref(null)
const resumeRef = ref(null)
const resultRef = ref(null)
const iconRefs = ref([])
const hud = reactive({ altitude: null, time: null, points: null, speed: null, marker: null })

const phase = ref('idle') // idle → count → run ⇄ paused → over
const loading = ref(false)
const drawn = ref(false) // the canvas shows something, the SVG still can go
const demoPaused = ref(false)
const best = ref(null)
const count = ref(0)
const hint = ref(false)
const multiplier = ref(1)
const sign = shallowRef(null)
const result = shallowRef(null)
const soundOn = ref(false)
const announcement = ref('')

const playing = () => phase.value !== 'idle'

let race = null
let module = null
let visible = false
let gone = false
let nearObserver = null
let viewObserver = null
let signTimer = 0
let hintTimer = 0
let leaving = null // resolves when the browser history is back where the game was started

/* --- Loading and attract mode ---------------------------------------------- */

async function load() {
  if (race) return race
  module ??= import('@/game/engine.js')
  try {
    const [{ createRace, drawIcon }] = await Promise.all([
      module,
      // Boards and notes are drawn with the fonts of the page
      ...['900 20px "Archivo Variable"', '20px "Gochi Hand"'].map((font) =>
        document.fonts.load(font).catch(() => {}),
      ),
    ])
    if (gone || race) return race
    race = createRace(
      canvasRef.value,
      { onHud, onCount, onEvent, onPause, onOver },
      { calm: reducedMotion.value },
    )
    if (import.meta.env.DEV) canvasRef.value.race = race // handle for playtests
    iconRefs.value.forEach((canvas) => drawIcon(canvas, canvas.dataset.sprite))
    drawn.value = true
    return race
  } catch {
    module = null
    return null
  }
}

function idle() {
  if (!race || playing()) return
  if (visible) race.attract()
  else race.rest()
}

function toggleDemo() {
  demoPaused.value = !demoPaused.value
  race?.setDemoPaused(demoPaused.value)
}

/* --- Playing ---------------------------------------------------------------- */

/** The slope is prepared overnight: everybody gets the same one, tomorrow there is a new one. */
const seedOfToday = () => Number(toISODate(now.value).replaceAll('-', ''))

async function begin() {
  if (loading.value || playing()) return
  loading.value = true
  const [game] = await Promise.all([load(), leaving])
  loading.value = false
  if (!game) {
    show('Die Talabfahrt lädt gerade nicht. Netz prüfen und nochmals versuchen.', { icon: '⛷' })
    return
  }
  const rect = slotRef.value.getBoundingClientRect()
  phase.value = 'count'
  await nextTick()
  if (!reducedMotion.value) {
    // The slope opens up from its place on the page to the whole window
    const { innerWidth, innerHeight } = window
    const from = `inset(${rect.top}px ${innerWidth - rect.right}px ${innerHeight - rect.bottom}px ${rect.left}px)`
    stageRef.value.animate([{ clipPath: from }, { clipPath: 'inset(0px)' }], {
      duration: 480,
      easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
    })
  }
  run()
}

function run() {
  phase.value = 'count'
  addEntry()
  result.value = null
  sign.value = null
  multiplier.value = 1
  race.setSound(soundOn.value)
  race.play(seedOfToday())
  hint.value = true
  clearTimeout(hintTimer)
  hintTimer = setTimeout(() => (hint.value = false), 6500)
  canvasRef.value.focus({ preventScroll: true })
  announcement.value = 'Los geht’s. Blaue Piste.'
}

function resume() {
  if (phase.value !== 'paused') return
  phase.value = 'count'
  addEntry()
  race.setSound(soundOn.value)
  race.resume()
  canvasRef.value.focus({ preventScroll: true })
}

function quit() {
  phase.value = 'idle'
  result.value = null
  sign.value = null
  hint.value = false
  race.setSound(false)
  if (visible) race.attract()
  else race.rest()
  nextTick(() => startRef.value?.focus({ preventScroll: true }))
  leaving = removeEntry().then(returnToSlope)
}

/** The page may have another shape by now, e.g. because the phone was turned. */
async function returnToSlope() {
  await new Promise(requestAnimationFrame) // the browser restores its own scroll position first
  if (gone || playing()) return
  const { top, bottom } = startRef.value.getBoundingClientRect()
  if (bottom > 0 && top < window.innerHeight) return
  slotRef.value.scrollIntoView({ block: 'end', behavior: 'instant' })
}

function toggleSound() {
  soundOn.value = !soundOn.value
  saveSoundPreference(soundOn.value)
  race?.setSound(soundOn.value && playing())
}

/* --- «Back» closes the game, not the website ----------------------------------- */

// The game has its own entry in the browser history. «Back» during a run is a break, in a break it
// is the end – and whoever leaves with a button takes the entry along, or the next «back» would
// seem to do nothing.
const inGameEntry = () => Boolean(history.state?.race)

function addEntry() {
  if (!inGameEntry()) history.pushState({ race: true }, '')
}

function removeEntry() {
  if (!inGameEntry()) return Promise.resolve()
  return new Promise((resolve) => {
    window.addEventListener('popstate', resolve, { once: true })
    setTimeout(resolve, 500)
    history.back()
  })
}

function onPopState() {
  if (!playing()) {
    // «Forward» into a game that is over
    leaving = removeEntry()
  } else if (phase.value === 'run' || phase.value === 'count') {
    race.pause()
    addEntry()
  } else if (!inGameEntry()) {
    quit()
  }
}

/* --- What the game reports --------------------------------------------------- */

const write = (el, text) => {
  if (el && el.textContent !== text) el.textContent = text
}

// Ten times a second: straight into the DOM, Vue has better things to do
function onHud(state) {
  const { course } = state
  write(hud.altitude, lit(Math.round(course.altitudeAt(state.y))))
  write(hud.time, lit(formatTime(state.time)))
  write(hud.points, lit(formatPoints(state.score)))
  write(hud.speed, lit(toKmh(state.speed)))
  const progress = Math.min(1, Math.max(0, state.y / course.finishY))
  if (hud.marker) hud.marker.style.transform = `translateX(${progress * 100}%)`
  multiplier.value = state.multiplier
}

function onCount(n) {
  count.value = n
  if (n <= 0 && phase.value === 'count') phase.value = 'run'
}

function showSign(id) {
  sign.value = { id, label: PISTES[id].label, level: PISTES[id].level, text: SIGNS[id] }
  clearTimeout(signTimer)
  signTimer = setTimeout(() => (sign.value = null), 3000)
}

function onEvent({ type, data }) {
  if (type === 'start') showSign('blue')
  if (type === 'stage') {
    showSign(data)
    announcement.value = `${PISTES[data].label}, ${PISTES[data].level}. ${SIGNS[data]}`
  }
  if (type === 'crash') {
    announcement.value = 'Sturz. Es geht gleich weiter.'
    if (!reducedMotion.value) navigator.vibrate?.(70)
  }
}

function onPause() {
  phase.value = 'paused'
  announcement.value = 'Pause.'
  nextTick(() => resumeRef.value?.focus({ preventScroll: true }))
}

function onOver(state) {
  const { score, time, stats } = state
  const record = !best.value || score > best.value.score
  if (record) {
    best.value = { score, time }
    saveBest(best.value)
  }
  result.value = {
    score,
    time,
    stats: { ...stats },
    record,
    rank: rankFor(score),
    topSpeed: toKmh(stats.topSpeed),
    date: toISODate(now.value),
  }
  phase.value = 'over'
  announcement.value = `Im Ziel. ${shareText(result.value)}`
  // Focus the card, not the button: thumbs and space bars are still skiing
  nextTick(() => resultRef.value?.focus({ preventScroll: true }))
}

async function share() {
  const text = shareText(result.value)
  const url = `${location.origin}${location.pathname}#rennen`
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Talabfahrt Chestehouz', text, url })
      return
    } catch (error) {
      if (error.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`)
    show('Resultat kopiert. Ab in den Chat damit.', { icon: '✓' })
  } catch {
    show('Kopieren hat nicht geklappt. Mach einen Screenshot, der gilt auch.', { icon: '✕' })
  }
}

/* --- Keyboard and focus -------------------------------------------------------- */

function onKeydown(event) {
  if (!playing()) return
  const { key } = event
  const onButton = event.target instanceof HTMLButtonElement
  if (key === 'Tab') return keepFocus(event)
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (key === 'Escape' || key === 'p' || key === 'P') {
    event.preventDefault()
    if (phase.value === 'over') quit()
    else if (phase.value === 'paused') resume()
    else race.pause()
  } else if (key === 'm' || key === 'M') {
    toggleSound()
  } else if (key === 'Enter' && phase.value === 'over' && !onButton && !event.repeat) {
    event.preventDefault()
    run()
  }
}

/** While the game covers the page, Tab stays inside. */
function keepFocus(event) {
  const items = [...stageRef.value.querySelectorAll('button, [tabindex="0"]')].filter(
    (el) => el.offsetParent !== null,
  )
  if (!items.length) return
  const first = items[0]
  const last = items[items.length - 1]
  const inside = items.includes(document.activeElement)
  if (
    event.shiftKey ? document.activeElement === first || !inside : document.activeElement === last
  ) {
    event.preventDefault()
    ;(event.shiftKey ? last : first).focus()
  }
}

function onWheel(event) {
  if (playing() && !event.target.closest('.race__over')) event.preventDefault()
}

watch(reducedMotion, (value) => race?.setCalm(value))

onMounted(() => {
  best.value = readBest()
  soundOn.value = readSoundPreference()
  nearObserver = new IntersectionObserver(
    async (entries) => {
      if (!entries[entries.length - 1].isIntersecting) return
      nearObserver.disconnect()
      await load()
      idle()
    },
    { rootMargin: '70% 0px' },
  )
  nearObserver.observe(slotRef.value)
  viewObserver = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting
    idle()
  })
  viewObserver.observe(slotRef.value)
  window.addEventListener('popstate', onPopState)
  leaving = removeEntry() // the page was reloaded in the middle of a run
})

onBeforeUnmount(() => {
  gone = true
  nearObserver?.disconnect()
  viewObserver?.disconnect()
  window.removeEventListener('popstate', onPopState)
  clearTimeout(signTimer)
  clearTimeout(hintTimer)
  race?.destroy()
})
</script>

<template>
  <section id="rennen" class="race" aria-labelledby="race-title">
    <div class="race__sky">
      <div class="container race__head">
        <h2 id="race-title" v-reveal:title class="section-title race__title">
          <span>Kei Renne.</span> <span>Usser das do.</span>
        </h2>
        <p v-reveal class="section-intro race__intro">
          Eine Ausnahme muss sein: dieses kleine Spiel. Von 2255 m bis nach Chestehouz, jede Nacht
          frisch präpariert. Morgen stehen die Tannen anders.
        </p>
      </div>
      <RaceSky class="race__ridge" />
    </div>

    <div ref="slotRef" class="race__slot">
      <div
        ref="stageRef"
        class="race__stage"
        :class="{ 'is-playing': phase !== 'idle', 'is-drawn': drawn }"
        :role="phase === 'idle' ? undefined : 'dialog'"
        :aria-modal="phase === 'idle' ? undefined : 'true'"
        :aria-label="phase === 'idle' ? undefined : 'Talabfahrt, das Spiel'"
        @keydown="onKeydown"
        @wheel="onWheel"
      >
        <RaceStill v-if="!drawn" />
        <canvas
          ref="canvasRef"
          class="race__canvas"
          :role="phase === 'idle' ? 'img' : 'application'"
          :tabindex="phase === 'run' || phase === 'count' ? 0 : phase === 'idle' ? undefined : -1"
          :aria-label="
            phase === 'idle'
              ? 'Vorschau des Spiels: Ein Skifahrer schwingt zwischen Toren, Tannen und Dosen talwärts.'
              : 'Spielfeld: Skifahrer von oben, die Piste führt nach unten.'
          "
          aria-describedby="race-controls"
        />

        <!-- Lift station: before the start -->
        <div v-if="phase === 'idle'" class="container race__station">
          <div class="race__board led-board">
            <p class="led race__board-title">Talabfahrt</p>
            <button
              v-if="drawn && !reducedMotion"
              type="button"
              class="race__demo"
              @click="toggleDemo"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path v-if="demoPaused" d="M8 5v14l11-7z" />
                <path v-else d="M7 5h4v14H7zM13 5h4v14h-4z" />
              </svg>
              <span class="visually-hidden">
                {{ demoPaused ? 'Vorschau abspielen' : 'Vorschau anhalten' }}
              </span>
            </button>
            <dl class="led race__board-rows">
              <div>
                <dt>Piste</dt>
                <dd class="race__open">offen</dd>
              </div>
              <div>
                <dt>Länge</dt>
                <dd>1 Minute und e chli</dd>
              </div>
              <div>
                <dt>Lift retour</dt>
                <dd>keiner</dd>
              </div>
              <div>
                <dt>Dein Rekord</dt>
                <dd v-if="best">
                  <span class="visually-hidden">{{ formatPoints(best.score) }}</span>
                  <span aria-hidden="true">{{ lit(formatPoints(best.score)) }}</span>
                </dd>
                <dd v-else>keiner</dd>
              </div>
            </dl>
          </div>
          <p id="race-note" class="visually-hidden">
            Ein Spiel fürs Auge: Ohne Sicht auf die Piste lässt es sich nicht steuern. Du verpasst
            nichts, was du für den Club brauchst. Esc macht Pause, dort kannst du aufhören.
          </p>
          <button
            ref="startRef"
            type="button"
            class="btn btn--red race__start"
            aria-describedby="race-note race-controls"
            :aria-busy="loading"
            @click="begin"
          >
            {{ loading ? 'Bügel zu …' : 'Losfahren' }}
          </button>
        </div>

        <!-- During the run -->
        <template v-if="phase !== 'idle'">
          <div class="race__top" :class="{ 'is-over': phase === 'over' }">
            <div class="race__hud led-board" aria-hidden="true">
              <p>
                <span class="race__unit">Höhe</span>
                <span class="led"><b :ref="(el) => (hud.altitude = el)">2255</b> m</span>
              </p>
              <p>
                <span class="race__unit">Zeit</span>
                <span class="led"><b :ref="(el) => (hud.time = el)">0:00.0</b></span>
              </p>
              <p>
                <span class="race__unit">
                  Punkte<span v-if="multiplier > 1" class="race__multi">×{{ multiplier }}</span>
                </span>
                <span class="led"><b :ref="(el) => (hud.points = el)">0</b></span>
              </p>
              <p>
                <span class="race__unit">km/h</span>
                <span class="led"><b :ref="(el) => (hud.speed = el)">0</b></span>
              </p>
              <div class="race__progress">
                <i v-for="id in ['blue', 'red', 'black', 'yellow']" :key="id" :class="`is-${id}`" />
                <span :ref="(el) => (hud.marker = el)" class="race__marker" />
              </div>
            </div>
            <button
              v-if="phase === 'run' || phase === 'count'"
              type="button"
              class="race__pause"
              @click="race.pause()"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
              </svg>
              <span class="visually-hidden">Pause</span>
            </button>
          </div>

          <Transition name="sign">
            <p v-if="sign" :key="sign.id" class="race__sign" aria-hidden="true">
              <span class="race__disc" :class="`is-${sign.id}`" />
              <span>
                <strong>{{ sign.label }}, {{ sign.level }}</strong>
                <span>{{ sign.text }}</span>
              </span>
            </p>
          </Transition>

          <p v-if="phase === 'count' && count > 0" :key="count" class="race__count display">
            {{ count }}
          </p>

          <Transition name="fade">
            <p v-if="hint && (phase === 'count' || phase === 'run')" class="race__hint">
              <span class="race__for-touch">Finger halten und hinziehen, wo du hinwillst.</span>
              <span class="race__for-keys">
                <kbd>←</kbd> <kbd>→</kbd> lenken, <kbd>↓</kbd> Hocke, <kbd>↑</kbd> Stemmbogen. Oder
                Maus gedrückt halten.
              </span>
            </p>
          </Transition>

          <div v-if="phase === 'paused'" class="race__veil">
            <div class="race__break">
              <h3 class="display">Kurze Lage&shy;besprechung.</h3>
              <button ref="resumeRef" type="button" class="btn btn--red" @click="resume">
                Weiterfahren
              </button>
              <button type="button" class="btn btn--light" @click="run">Nochmals von oben</button>
              <button type="button" class="btn btn--light" @click="toggleSound">
                Ton: {{ soundOn ? 'an' : 'aus' }}
              </button>
              <button type="button" class="btn btn--ghost-light" @click="quit">Aufhören</button>
            </div>
          </div>

          <div v-if="phase === 'over' && result" class="race__over">
            <div class="race__result">
              <div ref="resultRef" class="race__pass" tabindex="-1">
                <ResultPass :result="result" />
              </div>
              <div class="race__actions">
                <button type="button" class="btn btn--red" @click="run">Nochmals</button>
                <button type="button" class="btn btn--light" @click="share">Resultat teilen</button>
                <button type="button" class="btn btn--ghost-light" @click="quit">
                  Zurück zur Seite
                </button>
              </div>
            </div>
          </div>
        </template>

        <p class="visually-hidden" aria-live="polite">{{ announcement }}</p>
      </div>
    </div>

    <!-- The slope runs out below: what stands around up there, explained with the felt pen -->
    <div class="race__foot">
      <div class="container race__legend">
        <h3 class="race__legend-title">Zeichenerklärung</h3>
        <svg
          v-if="drawn"
          class="race__run"
          viewBox="0 0 1240 114"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <path
            v-for="part in ['groove', 'ridge']"
            :key="part"
            :class="`is-${part}`"
            d="M-1000 70C-900 30-800 100-660 96S-470 40-360 46-220 104-150 98-50 52 26 58 130 108 195 100 262 54 331 58 410 108 474 102 540 48 600 58 650 76 690 72"
          />
        </svg>
        <ul class="race__signs" role="list">
          <li v-for="item in LEGEND" :key="item.sprite" :class="`is-${item.sprite}`">
            <canvas ref="iconRefs" :data-sprite="item.sprite" aria-hidden="true" />
            <p class="hand">
              {{ item.label }} <strong>{{ item.value }}</strong>
            </p>
          </li>
        </ul>
      </div>
      <!-- … until the mountain throws its shadow over it: dusk, then the night of the gallery -->
      <svg
        class="race__ridge-shadow"
        viewBox="0 0 1440 72"
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M0 58 118 40l70 12 150-42 62 24 96-16 128 38 92-28 60 12 176-38 84 32 72-14 130 32 82-24 120 20v26H0z"
        />
      </svg>
      <div class="race__dusk">
        <p id="race-controls" class="container race__controls">
          <span class="race__for-touch">
            So geht’s: Finger auf der Piste halten und dorthin ziehen, wo du hinwillst. Loslassen
            heisst geradeaus.
          </span>
          <span class="race__for-keys">
            So geht’s: mit <kbd>←</kbd> <kbd>→</kbd> oder gedrückter Maus lenken, <kbd>↓</kbd> für
            die Hocke, <kbd>↑</kbd> für den Stemmbogen, <kbd>Esc</kbd> für die Pause.
          </span>
          Wer knapp vorbeifährt, kriegt Punkte. Wer nicht vorbeifährt, kriegt Schnee.
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.race {
  --race-snow: #faedeb;
  position: relative;
  background: var(--race-snow);
  color: var(--c-ink);
}

/* --- Evening sky ------------------------------------------------------------ */

.race__sky {
  position: relative;
  display: grid;
  grid-template-rows: auto auto;
  padding-top: var(--section-pad);
  overflow: hidden;
  background: linear-gradient(
    #ff5a1f 0%,
    var(--c-orange) 22%,
    #ff8b4c 46%,
    #ffab76 66%,
    #ffcba2 84%,
    #ffdcbe 100%
  );
}

.race__head {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: clamp(1.25rem, 2.5vw, 2rem);
}

.race__title {
  font-size: clamp(2.3rem, 10.6vw, 8.6rem);
}

.race__title span {
  display: block;
  white-space: nowrap;
}

.race__intro {
  font-weight: 560;
}

.race__ridge {
  height: max(210px, 25vw); /* never less than the drawing needs at this width */
  margin-top: clamp(-7rem, -5vw, -1rem);
}

/* --- The slope ---------------------------------------------------------------- */

.race__slot {
  position: relative;
  height: clamp(560px, 82vh, 760px);
  height: clamp(560px, 82svh, 760px);
}

.race__stage {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: var(--race-snow);
}

.race__canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  outline: none;
}

.is-drawn .race__canvas {
  opacity: 1;
  transition: opacity 0.5s;
}

/* On the page the slope grows out of the ridge above it and runs out into the legend below (the
   canvas does this by itself) */
.race__stage :deep(.race-still) {
  --edges: linear-gradient(transparent, #000 8rem, #000 calc(100% - 8rem), transparent);
  -webkit-mask-image: var(--edges);
  mask-image: var(--edges);
}

.race__stage.is-playing {
  position: fixed;
  z-index: 65; /* above header and rail, below toasts */
  height: 100vh;
  height: 100dvh;
  overscroll-behavior: contain;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
}

.is-playing .race__canvas {
  touch-action: none;
  cursor: crosshair;
}

/* --- Station board and start button ----------------------------------------------- */

.race__station {
  position: absolute;
  inset: auto 0 clamp(1.5rem, 5vh, 3.5rem);
  display: grid;
  justify-items: start;
  gap: 0.75rem;
  pointer-events: none;
}

.race__station > * {
  width: min(100%, 23rem);
  pointer-events: auto;
}

.race__board {
  position: relative;
  padding: 1.1rem 1.25rem 1.2rem;
  background-color: var(--c-led-bg);
}

.race__board-title {
  font-size: 2.1rem;
  line-height: 1;
}

.race__board-rows {
  display: grid;
  gap: 0.35rem;
  margin-top: 0.9rem;
  padding-top: 0.9rem;
  border-top: 1px solid rgb(255 255 255 / 0.16);
  font-size: 1.02rem;
}

.race__board-rows div {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
}

.race__board-rows dd {
  text-align: right;
}

.race__open {
  color: #63e08a;
  text-shadow: 0 0 0.5em rgb(99 224 138 / 0.55);
}

.race__start {
  min-height: 64px;
  font-size: 1.35rem;
  font-weight: 850;
}

.race__demo,
.race__pause {
  display: grid;
  flex: none;
  place-items: center;
  width: 48px;
  height: 48px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-sign);
  background: var(--c-led-bg);
  color: #fff;
}

.race__demo {
  position: absolute;
  top: 0.55rem;
  right: 0.55rem;
  background: none;
  color: #b9c2d3;
}

.race__demo svg,
.race__pause svg {
  width: 22px;
  height: 22px;
  fill: currentColor;
}

.race__demo:hover,
.race__pause:hover {
  background: #2a3040;
}

/* --- HUD --------------------------------------------------------------------------- */

.race__top {
  position: absolute;
  top: max(0.75rem, env(safe-area-inset-top));
  left: max(0.75rem, env(safe-area-inset-left));
  right: max(0.75rem, env(safe-area-inset-right));
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.5rem;
  pointer-events: none;
}

.race__top > * {
  pointer-events: auto;
}

.race__top.is-over {
  display: none;
}

.race__hud {
  position: relative;
  display: grid;
  grid-template-columns: 1.05fr 1.1fr 1.1fr 0.75fr;
  flex: 0 1 34rem;
  gap: 0 0.5rem;
  padding: 0.5rem 0.75rem 0.95rem;
  background-color: var(--c-led-bg);
}

.race__unit {
  display: block;
  color: #b9c2d3;
  font-size: 0.72rem;
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
}

.race__hud .led {
  font-size: clamp(1.02rem, 4.4vw, 1.75rem);
  white-space: nowrap;
}

.race__hud b {
  font-weight: inherit;
}

.race__multi {
  margin-left: 0.35em;
  padding: 0 0.3em;
  border-radius: 2px;
  background: var(--c-yellow);
  color: var(--c-ink);
  font-weight: 800;
}

.race__progress {
  position: absolute;
  inset: auto 0.75rem 0.45rem;
  display: grid;
  grid-template-columns: 5280fr 7900fr 8620fr 7100fr; /* lengths of the four slopes */
  gap: 2px;
}

.race__progress i {
  height: 4px;
  background: var(--piste);
}

.is-blue {
  --piste: #3d8bf0;
}

.is-red {
  --piste: #f04a41;
}

.is-black {
  --piste: #7b859b;
}

.is-yellow {
  --piste: var(--c-yellow);
}

.race__marker {
  position: absolute;
  inset: -4px 0 auto;
  height: 12px;
}

.race__marker::before {
  content: '';
  position: absolute;
  left: -2px;
  width: 4px;
  height: 12px;
  background: #fff;
}

/* --- Signs on the way down ------------------------------------------------------------ */

.race__sign {
  position: absolute;
  top: calc(max(0.75rem, env(safe-area-inset-top)) + 5.1rem);
  left: max(0.75rem, env(safe-area-inset-left));
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.6rem 1.1rem 0.6rem 0.65rem;
  border-radius: var(--radius-sign);
  background: #fff;
  color: var(--c-ink);
  line-height: 1.2;
  box-shadow: var(--shadow-1);
  pointer-events: none;
}

.race__sign strong {
  display: block;
  font-size: 1.15rem;
  font-stretch: 118%;
  font-weight: 850;
}

.race__disc {
  flex: none;
  width: 2.3rem;
  height: 2.3rem;
  border-radius: 50%;
  background: var(--piste);
}

.race__disc.is-blue {
  --piste: var(--c-blue);
}

.race__disc.is-red {
  --piste: var(--c-red);
}

.race__disc.is-black {
  --piste: var(--c-black);
}

.race__disc.is-yellow {
  border-radius: 3px;
  transform: rotate(45deg) scale(0.76);
}

.sign-enter-active,
.sign-leave-active {
  transition:
    transform 0.45s var(--ease-out),
    opacity 0.3s;
}

.sign-enter-from,
.sign-leave-to {
  opacity: 0;
  transform: translateX(-40%);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.4s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.race__count {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--c-ink);
  font-size: clamp(9rem, 34vmin, 20rem);
  pointer-events: none;
  animation: count 0.6s var(--ease-out);
}

@keyframes count {
  from {
    opacity: 0;
    font-stretch: 62%;
    transform: scale(1.5);
  }
}

.race__hint {
  position: absolute;
  bottom: max(1.25rem, env(safe-area-inset-bottom));
  left: 50%;
  width: max-content;
  max-width: calc(100% - 2rem);
  padding: 0.7rem 1.1rem;
  border-radius: var(--radius-sign);
  background: var(--c-ink);
  color: #fff;
  font-weight: 600;
  line-height: 1.6;
  text-align: center;
  transform: translateX(-50%);
  pointer-events: none;
}

kbd {
  display: inline-grid;
  place-items: center;
  min-width: 1.7em;
  padding: 0 0.35em;
  border: 1.5px solid currentColor;
  border-radius: 4px;
  font: inherit;
  font-weight: 700;
  line-height: 1.45;
}

.race__for-touch {
  display: none;
}

@media (pointer: coarse) {
  .race__for-touch {
    display: inline;
  }

  .race__for-keys {
    display: none;
  }
}

/* --- Pause and finish --------------------------------------------------------------------- */

.race__veil {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgb(11 24 56 / 0.78);
  color: #fff;
}

.race__break {
  display: grid;
  gap: 0.75rem;
  width: min(100%, 24rem);
}

.race__break h3 {
  margin-bottom: 1rem;
  font-size: clamp(2rem, 8.6vw, 3rem);
}

.race__over {
  position: absolute;
  inset: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  background: linear-gradient(100deg, rgb(11 24 56 / 0.72), rgb(11 24 56 / 0.25) 55%, transparent);
  animation: over 0.5s;
}

@keyframes over {
  from {
    opacity: 0;
  }
}

.race__result {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: center;
  gap: 1rem;
  width: min(100%, 27rem);
  margin-inline: clamp(0rem, 7vw, 8rem) auto;
  padding: max(1rem, env(safe-area-inset-top)) 1rem max(1rem, env(safe-area-inset-bottom));
}

.race__pass {
  outline: none;
}

.race__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.6rem;
}

.race__actions .btn {
  padding-inline: 0.8em;
}

.race__actions .btn:last-child {
  grid-column: 1 / -1;
}

/* There are lit windows behind it */
.race__actions .btn--ghost-light:not(:hover) {
  background: rgb(11 24 56 / 0.72);
}

.is-playing :focus-visible {
  outline-color: #fff;
}

.race__canvas:focus-visible {
  outline: none;
}

/* --- Legend ----------------------------------------------------------------------------------- */

.race__foot {
  overflow: hidden;
  background: linear-gradient(var(--race-snow) 25%, #f9cdc9);
}

.race__legend {
  --unit: clamp(1.05px, 0.105vw, 1.5px);
  position: relative;
}

.race__legend-title {
  font-size: 1.35rem;
  font-stretch: 118%;
  font-weight: 850;
  line-height: 1.1;
}

/* The things of the slope, all to the same scale: --unit is a world unit of the game */
.race__signs {
  position: relative;
  display: grid;
  grid-template-columns: 1.2fr 1fr 1fr 1.1fr 1.9fr 1.65fr 1.3fr;
  column-gap: 1rem;
  margin: -2.4rem 0 0;
}

.race__signs li {
  display: grid;
  grid-template-rows: calc(var(--unit) * 114) auto;
  min-width: 0;
}

.race__signs canvas {
  align-self: end;
  width: calc(var(--w, 0) * var(--unit));
  max-width: none;
  margin-bottom: calc(var(--below, 0) * var(--unit) * -1);
}

.race__signs p {
  position: relative;
  max-width: 9.5rem;
  padding-top: 0.75rem;
  font-size: 1.3rem;
  line-height: 1.02;
  transform: rotate(-1.5deg);
}

.race__signs li:nth-child(3n + 2) p {
  transform: rotate(1deg);
}

.race__signs strong {
  display: block;
  color: var(--c-red-dark);
  font-size: 1.6rem;
  font-weight: 400;
}

/* Somebody has been here already: past everything and over the ramp */
.race__run {
  position: absolute;
  top: -0.9rem;
  left: var(--gutter);
  width: calc(100% - 2 * var(--gutter));
  height: calc(var(--unit) * 114);
  overflow: visible;
  fill: none;
  stroke: #c3c3ef;
  stroke-width: 15px;
}

.race__run path {
  vector-effect: non-scaling-stroke;
}

.race__run .is-ridge {
  stroke: #faeae8;
  stroke-width: 7px;
}

/* --- Dusk -------------------------------------------------------------------------------------- */

.race__dusk {
  /* the shadows of the slope, the last lights of the run (game/light.js), the next section */
  background: linear-gradient(
    #a2aef0,
    #7a8fd8 calc(100% - 4.5rem),
    #3a5192 calc(100% - 1.75rem),
    var(--c-night)
  );
}

.race__ridge-shadow {
  display: block;
  width: 100%;
  height: max(56px, 5vw);
  margin-top: 0.75rem;
  fill: #a2aef0;
}

.race__controls {
  padding-block: 0.25rem 4.5rem;
}

@media (max-width: 1023px) {
  .race__run {
    display: none;
  }

  .race__signs {
    grid-template-columns: repeat(12, minmax(0, 1fr));
    row-gap: 0.75rem;
    margin-top: 0.4rem;
  }

  .race__signs li {
    grid-column: span 3;
  }

  .race__signs li:nth-child(-n + 4) {
    grid-template-rows: calc(var(--unit) * 66) auto;
  }

  .race__signs .is-rampshovelled {
    grid-column: span 4;
  }

  .race__signs .is-carright {
    grid-column: span 5;
  }
}

/* Two columns; the text finds room beside the small things */
@media (max-width: 639px) {
  .race__legend {
    --unit: 0.95px;
  }

  .race__signs {
    grid-template-columns: 1fr 1fr;
  }

  .race__signs li {
    grid-column: auto !important;
    align-items: end;
  }

  .race__signs p {
    font-size: 1.2rem;
  }

  .race__signs li:not(.is-rampshovelled, .is-carright) {
    grid-template: auto / 3.2rem 1fr;
  }

  .race__signs li:not(.is-rampshovelled, .is-carright) p {
    padding-top: 0;
  }

  .race__signs strong {
    font-size: 1.5rem;
    white-space: nowrap;
  }

  .race__signs .is-beanie {
    grid-column: 1 / -1 !important;
  }
}

@media (max-width: 380px) {
  .race__hud {
    grid-template-columns: repeat(3, auto) minmax(1.8rem, auto);
    gap: 0 0.35rem;
    padding-inline: 0.6rem;
  }

  .race__hud .led {
    font-size: 0.95rem;
  }
}

@media (max-width: 640px) {
  /* The start button belongs into the first view of the section */
  .race__sky {
    padding-top: 3.5rem;
  }

  .race__ridge {
    height: max(130px, 25vw);
  }

  .race__slot {
    height: clamp(320px, 48svh, 400px);
  }

  .race__station {
    justify-items: stretch;
  }

  .race__station > * {
    width: 100%;
  }

  .race__board {
    padding: 0.8rem 1rem 0.9rem;
  }

  .race__board-title {
    font-size: 1.7rem;
  }

  .race__board-rows {
    gap: 0.15rem;
    margin-top: 0.6rem;
    padding-top: 0.6rem;
    font-size: 0.97rem;
  }

  .race__board-rows div:nth-child(odd) {
    display: none;
  }

  .race__result {
    margin-inline: auto;
  }

  .race__over {
    background: linear-gradient(rgb(11 24 56 / 0.15), rgb(11 24 56 / 0.75));
  }
}

/* Phones held sideways: card and buttons side by side */
@media (max-height: 560px) and (min-width: 640px) {
  .race__slot {
    height: 480px;
  }

  .race__board-rows div:nth-child(-n + 2) {
    display: none;
  }

  .race__break {
    grid-template-columns: 1fr 1fr;
    width: min(100%, 34rem);
  }

  .race__break h3 {
    grid-column: 1 / -1;
    margin-bottom: 0;
  }

  .race__result {
    grid-template-columns: minmax(0, 1fr) 12rem;
    align-items: center;
    width: min(100%, 46rem);
    margin-inline: auto;
  }

  .race__actions {
    grid-template-columns: 1fr;
  }

  .race__sign {
    top: auto;
    bottom: 1rem;
  }
}

@media print {
  .race__station {
    display: none;
  }
}
</style>
