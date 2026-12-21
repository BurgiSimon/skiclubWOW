<script setup>
// «Der einzige Lift in Kestenholz»: a chairlift that carries the whole club, plus one empty chair
// that is a link to #mitmachen. The positions are computed per frame and only ever written as
// transforms; server render and reduced motion show the same picture standing still.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import LiftChair from './LiftChair.vue'
import {
  CHAIR_GAP,
  FIRS,
  FOREGROUND,
  PYLONS,
  RIDGES,
  WORLD,
  cablePath,
  cableY,
  fillChairs,
  groundY,
  returnY,
  swing,
} from './chair-lift.js'
import { useReducedMotion } from '@/composables/useReducedMotion.js'
import { club } from '@/data/club.js'
import { lit } from '@/utils/led.js'

const SPEED = 48 // units per second
const RETURN_CHAIRS = 12

const titleId = useId()
const joined = club.members - club.founders
const chairs = fillChairs(club.founders, club.members)
const free = chairs.length - 1 // index of the empty chair
const freeSeats = chairs.filter((chair) => !chair.riders.length).length

const EDGE_PATH = `M0 ${groundY(0)}L${WORLD.width} ${groundY(WORLD.width)}`
const GROUND_PATH = `${EDGE_PATH}V${WORLD.height}H0Z`
const CABLE_PATH = cablePath(cableY)
const RETURN_PATH = cablePath(returnY)

// Where the chairs stand before the script takes over (and without JavaScript): the empty one in
// view on every screen, the first two behind it, all others ahead.
const startX = (i) => 700 + (((free - i + 2) % chairs.length) - 2) * CHAIR_GAP
const startStyle = (i) => ({ '--x': startX(i), '--y': cableY(startX(i)).toFixed(1) })
const returnStyle = (i) => ({ '--x': 90 + i * 210, '--y': returnY(90 + i * 210).toFixed(1) })

const stage = ref(null)
const world = ref(null)
const line = ref(null)
const chairRefs = ref([])
const returnRefs = ref([])

const reducedMotion = useReducedMotion()
const stopped = ref(false) // by the visitor (or by default with reduced motion)
const held = ref(false) // somebody points at the empty chair
const inView = ref(false)
// Eighteen people are a lot of SVG: they board once the lift is about a screen away, so they weigh
// neither on the prerendered page nor on its start.
const near = ref(false)
const shownMembers = ref(club.members)
const moving = computed(() => inView.value && !stopped.value)

let unit = 1
let view = { from: 0, to: 1440 }
let gap = CHAIR_GAP
let offset = 0 // how far the empty chair has travelled
let speed = 0
let clock = 0
let last = 0
let frame = 0
let glide = null

const mod = (a, b) => ((a % b) + b) % b

function measure() {
  const box = world.value.getBoundingClientRect()
  const window_ = line.value.getBoundingClientRect()
  unit = box.width / WORLD.width
  view = { from: (window_.left - box.left) / unit, to: (window_.right - box.left) / unit }
  // enough slack at both ends that nobody sees a chair jump back to the start
  gap = Math.max(CHAIR_GAP, (view.to - view.from + 260) / chairs.length)
}

function place() {
  const loop = gap * chairs.length
  const start = view.from - 175
  chairRefs.value.forEach((el, i) => {
    const x = start + mod(offset + (free - i) * gap - start, loop)
    const tilt = swing(x, clock, i)
    el.style.transform = `translate3d(${x * unit}px,${cableY(x) * unit}px,0) rotate(${tilt}deg)`
    // no layer for chairs nobody sees (the link has to stay focusable, though)
    const hidden = i !== free && (x < view.from - 170 || x > view.to + 75)
    el.style.visibility = hidden ? 'hidden' : ''
  })
  const backLoop = Math.max(210 * RETURN_CHAIRS, view.to - view.from + 200)
  returnRefs.value.forEach((el, i) => {
    const x = view.from - 90 + mod((i * backLoop) / RETURN_CHAIRS - offset * 0.8, backLoop)
    const tilt = swing(-x, clock, i) * 0.8
    el.style.transform = `translate3d(${x * unit}px,${returnY(x) * unit}px,0) rotate(${tilt}deg)`
  })
}

function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  const target = stopped.value || held.value ? 0 : SPEED
  speed += (target - speed) * Math.min(1, dt * (target ? 2.2 : 6))
  if (glide) {
    glide.t = Math.min(1, glide.t + dt / 0.6)
    offset = glide.from + (glide.to - glide.from) * (1 - Math.pow(1 - glide.t, 3))
    if (glide.t === 1) glide = null
  } else {
    offset += speed * dt
  }
  clock += dt
  place()
  // roll out softly, then stop completely
  const idle = stopped.value && speed < 0.5 && !glide
  if (idle) speed = 0
  frame = inView.value && !idle ? requestAnimationFrame(tick) : 0
}

function wake() {
  if (frame || !inView.value) return
  last = performance.now()
  frame = requestAnimationFrame(tick)
}

const centre = () => view.from + (view.to - view.from) * 0.5 - 20

/** The empty chair got the keyboard focus: bring it to the middle, wherever it was. */
function onFreeFocus(event) {
  if (!event.target.matches(':focus-visible')) return
  held.value = true
  const loop = gap * chairs.length
  const start = view.from - 175
  const x = start + mod(offset - start, loop)
  offset = x
  if (reducedMotion.value || stopped.value) {
    offset = centre()
    place()
  } else {
    glide = { t: 0, from: x, to: centre() }
    wake()
  }
}

function toggle() {
  stopped.value = !stopped.value
  wake()
}

/* The board counts from the founders to today's number the first time it comes into view. */
let countTimer = 0
function countUp() {
  if (shownMembers.value >= club.members) return
  shownMembers.value += 1
  countTimer = setTimeout(countUp, 130)
}

let resizeObserver = null
let viewObserver = null
let nearObserver = null
let boardObserver = null

watch([inView, stopped], wake)

function board() {
  near.value = true
  nearObserver?.disconnect()
}

/** On paper: everybody on board and the final numbers, wherever the reader has scrolled to. */
function onBeforePrint() {
  board()
  boardObserver?.disconnect()
  clearTimeout(countTimer)
  shownMembers.value = club.members
}

onMounted(async () => {
  await nextTick()
  if (!world.value) return
  measure()
  stopped.value = reducedMotion.value
  // start with the empty chair in view: it is the point of the whole lift
  offset = view.from + (view.to - view.from) * (view.to - view.from < 700 ? 0.42 : 0.3)
  place()

  resizeObserver = new ResizeObserver(() => {
    measure()
    if (stopped.value && !frame) offset = centre()
    place()
  })
  resizeObserver.observe(stage.value)

  viewObserver = new IntersectionObserver(
    (entries) => {
      inView.value = entries[entries.length - 1].isIntersecting
    },
    { rootMargin: '80px 0px' },
  )
  viewObserver.observe(line.value)

  nearObserver = new IntersectionObserver(
    (entries) => {
      if (entries[entries.length - 1].isIntersecting) board()
    },
    { rootMargin: '100% 0px' },
  )
  nearObserver.observe(stage.value)
  window.addEventListener('beforeprint', onBeforePrint)

  if (reducedMotion.value) return
  const hut = stage.value.querySelector('.hut')
  if (hut.getBoundingClientRect().top < window.innerHeight) return
  shownMembers.value = club.founders
  boardObserver = new IntersectionObserver(
    (entries) => {
      if (!entries[entries.length - 1].isIntersecting) return
      boardObserver.disconnect()
      countTimer = setTimeout(countUp, 700)
    },
    { rootMargin: '0px 0px -25% 0px' },
  )
  boardObserver.observe(hut)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  clearTimeout(countTimer)
  resizeObserver?.disconnect()
  viewObserver?.disconnect()
  nearObserver?.disconnect()
  window.removeEventListener('beforeprint', onBeforePrint)
  boardObserver?.disconnect()
})
</script>

<template>
  <div ref="stage" class="lift" :class="{ 'is-still': !moving }">
    <div class="container lift__head">
      <h3 :id="titleId" v-reveal:title class="lift__title">
        <span>Der einzige Lift</span> <span>in Kestenholz</span>
      </h3>
      <div v-reveal="100" class="lift__text">
        <p>
          Den halben im Kofferraum nicht mitgezählt. Er steht auf keiner Karte, trägt aber den
          ganzen Club: {{ club.founders }} Gründer mit goldenem Helm und {{ joined }}, die unterwegs
          zugestiegen sind. Ein Sessel fährt leer mit.
        </p>
        <div class="lift__actions">
          <a href="#mitmachen" class="btn btn--red btn--arrow"
            >Platz {{ club.members + 1 }} isch no frei</a
          >
          <button type="button" class="btn btn--ghost-dark" @click="toggle">
            <AppIcon :name="stopped ? 'play' : 'pause'" />
            {{ stopped ? 'Lift starten' : 'Lift anhalten' }}
          </button>
        </div>
      </div>
    </div>

    <div class="lift__stage">
      <!-- valley station with the LED board; the chairs come out from behind it -->
      <div class="hut">
        <svg class="hut__roof" viewBox="0 0 400 96" preserveAspectRatio="none" aria-hidden="true">
          <path d="M4 92 200 22 396 92Z" fill="var(--c-night-2)" />
          <path
            d="M2 90C14 70 184 6 200 6S386 70 398 90C392 98 384 84 376 88S362 80 352 80 340 70 330 72 312 58 300 60 270 46 258 46 222 28 200 28 158 46 144 46 112 60 100 60 80 72 70 72 58 80 46 80 30 88 22 88 8 98 2 90Z"
            fill="#fff"
          />
        </svg>
        <div class="hut__wall">
          <p class="hut__sign">
            <span class="hut__name">Sesselbahn Chestehouz</span>
            <span class="hut__nr">Anlage Nr. 1</span>
          </p>
          <div class="led-board hut__board">
            <dl class="led">
              <div>
                <dt>Mitglieder</dt>
                <dd>
                  <span aria-hidden="true">{{ lit(shownMembers) }}</span>
                  <span class="visually-hidden">{{ club.members }}</span>
                </dd>
              </div>
              <div>
                <dt>Gründer</dt>
                <dd>{{ club.founders }}</dd>
              </div>
              <div>
                <dt>Zugestiegen</dt>
                <dd>
                  <span aria-hidden="true">{{ lit(shownMembers - club.founders) }}</span>
                  <span class="visually-hidden">{{ joined }}</span>
                </dd>
              </div>
              <div>
                <dt>Freie Plätze</dt>
                <dd class="hut__blink">{{ freeSeats }}</dd>
              </div>
            </dl>
            <p class="led hut__status" :class="{ 'is-off': stopped }">
              {{ stopped ? 'Kurzer Halt' : 'In Betrieb' }}
            </p>
          </div>
        </div>
        <!-- phones: the station stands in a snowdrift of its own -->
        <svg class="hut__drift" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 24C50 26 70 8 112 10S178 26 224 24 300 4 336 8 380 20 400 20V40H0Z" />
          <path
            class="hut__drift-line"
            d="M0 24C50 26 70 8 112 10S178 26 224 24 300 4 336 8 380 20 400 20"
          />
        </svg>
      </div>

      <div class="scene" role="group" :aria-labelledby="titleId">
        <div ref="world" class="scene__world">
          <svg
            class="scene__layer"
            :viewBox="`0 0 ${WORLD.width} ${WORLD.height}`"
            aria-hidden="true"
          >
            <path :d="RIDGES[0]" fill="#dde9f4" />
            <path :d="RIDGES[1]" fill="#c7daed" />
            <!-- the village: church with the onion dome, some roofs -->
            <g class="village" transform="translate(700 511)">
              <path
                d="M-6 70V26L22 8 50 26V70ZM56 74V34L78 18H112L132 34V74ZM196 70V30L226 10 256 30V70ZM262 70V40H312V70Z"
              />
              <path d="M150 74V-14H174V74ZM174 74V30L190 16 214 34V74Z" />
              <path
                d="M147 -14H177C178 -22 169 -26 169 -31 169 -36 173 -37 173 -42 173 -49 164 -50 162 -60 160 -50 151 -49 151 -42 151 -37 155 -36 155 -31 155 -26 146 -22 147 -14ZM162 -76V-58M157 -70H167"
              />
              <path
                class="village__snow"
                d="M-12 28 22 5 56 28M52 36 78 16H112L137 36M190 32 226 7 262 32M260 40H314"
              />
            </g>
            <path :d="FOREGROUND" fill="#b7d0e9" />
          </svg>
        </div>

        <!-- everything that hangs on the cable; clipped where the line disappears into the station -->
        <div ref="line" class="scene__line">
          <div class="scene__world">
            <svg
              class="scene__layer"
              :viewBox="`0 0 ${WORLD.width} ${WORLD.height}`"
              aria-hidden="true"
            >
              <path class="cable cable--back" :d="RETURN_PATH" />
            </svg>
            <div
              v-for="i in RETURN_CHAIRS"
              ref="returnRefs"
              :key="i"
              class="hanger hanger--back"
              :style="returnStyle(i - 1)"
              aria-hidden="true"
            >
              <svg viewBox="-70 -14 230 296">
                <path
                  d="M0 2V38C0 62 22 62 30 82Q33 92 33 104V193H-22M33 126 18 116M33 150 18 140"
                />
                <path d="M33 128C16 146 -10 158 -34 152" />
              </svg>
            </div>
            <svg
              class="scene__layer"
              :viewBox="`0 0 ${WORLD.width} ${WORLD.height}`"
              aria-hidden="true"
            >
              <g
                v-for="(x, i) in PYLONS"
                :key="x"
                :transform="`translate(${x} ${cableY(x)})`"
                class="pylon"
              >
                <path d="M15 -6H31L34 420H9Z" fill="#c3d6e9" />
                <path d="M24 -6H31L34 420H24Z" fill="#8fb0d2" stroke="none" />
                <path d="M15 -6H31L34 420H9Z" />
                <path d="M-8 6 6 14 58 -38 46 -48Z" fill="#c3d6e9" />
                <path d="M-34 14H34L26 24H-26Z" fill="#8fb0d2" />
                <path d="M26 -44H66L60 -36H32Z" fill="#8fb0d2" />
                <circle
                  v-for="cx in [-27, -9, 9, 27]"
                  :key="cx"
                  :cx="cx"
                  cy="9"
                  r="7"
                  fill="#fff"
                />
                <circle
                  v-for="cx in [32, 42, 52, 62]"
                  :key="cx"
                  :cx="cx"
                  cy="-46"
                  r="4"
                  fill="#fff"
                />
                <path d="M3 150H43V182H3Z" fill="#ffcf1a" />
                <text x="23" y="175">{{ i + 1 }}</text>
              </g>
              <path class="cable" :d="CABLE_PATH" />
            </svg>
          </div>
        </div>

        <div class="scene__world scene__world--front">
          <svg
            class="scene__layer"
            :viewBox="`0 0 ${WORLD.width} ${WORLD.height}`"
            aria-hidden="true"
          >
            <path
              v-for="fir in FIRS"
              :key="fir.x"
              class="fir"
              :d="fir.d"
              :transform="`translate(${fir.x} ${fir.y.toFixed(1)})`"
            />
            <path :d="GROUND_PATH" fill="#fff" />
            <path class="scene__edge" :d="EDGE_PATH" />
          </svg>
        </div>

        <div class="scene__line">
          <div class="scene__world">
            <div
              v-for="(chair, i) in chairs"
              ref="chairRefs"
              :key="chair.id"
              class="hanger"
              :style="startStyle(i)"
            >
              <a
                v-if="i === free"
                href="#mitmachen"
                class="hanger__link"
                @pointerenter="held = true"
                @pointerleave="held = false"
                @focus="onFreeFocus"
                @blur="held = false"
              >
                <LiftChair :riders="chair.riders" />
                <span class="visually-hidden"
                  >Platz {{ club.members + 1 }} ist frei – mitmachen</span
                >
              </a>
              <LiftChair v-else-if="near" :riders="chair.riders" />
            </div>
          </div>
        </div>
      </div>

      <slot />
    </div>
  </div>
</template>

<style scoped>
/* One unit of the drawing. Everything in the scene is a multiple of it. */
.lift {
  --u: clamp(0.86px, 0.07vw, max(1.25px, 0.036vw));
  --climb: 0.082; /* keep in sync with CLIMB in chair-lift.js */
  --cam: 0; /* first visible unit */
  --cut: 0; /* units cut off at the top */
  --inset: max(var(--gutter), calc((100vw - var(--container)) / 2));
  --station: 0px; /* where the line starts */
  position: relative;
  isolation: isolate;
}

.lift__head {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 1.25rem clamp(2rem, 5vw, 5rem);
  align-items: end;
}

.lift__title {
  font-size: clamp(2rem, 4.7vw, 4.3rem);
  font-stretch: 125%;
  font-weight: 900;
  line-height: 0.96;
  letter-spacing: -0.035em;
}

.lift__title span {
  display: block;
  white-space: nowrap;
}

.lift__text {
  display: grid;
  gap: 1.4rem;
  font-size: clamp(1.05rem, 1.35vw, 1.2rem);
  line-height: 1.5;
}

.lift__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
}

/* below the slope everything is snow */
.lift__stage {
  position: relative;
  padding-bottom: 3rem;
  background: linear-gradient(transparent calc((700 - var(--cut)) * var(--u)), #fff 0);
}

/* --- Scene ---------------------------------------------------------------- */

.scene {
  position: relative;
  height: calc((720 - var(--cut)) * var(--u));
  overflow: hidden; /* old Safari */
  overflow: clip;
}

.scene__world {
  position: absolute;
  top: calc(var(--cut) * var(--u) * -1);
  left: calc(var(--cam) * var(--u) * -1);
  width: calc(2800 * var(--u));
  height: calc(720 * var(--u));
}

/* snow and firs: in front of the station, behind the gates of the chronicle */
.scene__world--front {
  z-index: 4;
  pointer-events: none;
}

.scene__layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.scene__line {
  position: absolute;
  inset: 0 0 0 var(--station);
  overflow: hidden;
  overflow: clip;
  pointer-events: none;
}

.scene__line .scene__world {
  margin-left: calc(var(--station) * -1);
}

.cable {
  fill: none;
  stroke: var(--c-ink);
  stroke-width: 3;
}

.cable--back {
  stroke: #86a5c8;
  stroke-width: 2;
}

.scene__edge {
  fill: none;
  stroke: var(--c-ink);
  stroke-width: 3;
}

.fir {
  fill: var(--c-glacier);
}

.village path {
  fill: #93b5d9;
}

.village .village__snow {
  fill: none;
  stroke: #fff;
  stroke-width: 6;
  stroke-linejoin: round;
}

.pylon path,
.pylon circle {
  stroke: var(--c-ink);
  stroke-width: 3;
  stroke-linejoin: round;
}

.pylon path[stroke='none'] {
  stroke: none;
}

.pylon path:not([fill]) {
  fill: none;
}

.pylon text {
  font-size: 24px;
  font-weight: 900;
  font-stretch: 100%;
  text-anchor: middle;
  fill: var(--c-ink);
}

/* --- Chairs --------------------------------------------------------------- */

.hanger {
  position: absolute;
  top: 0;
  left: 0;
  width: 0;
  height: 0;
  /* the script overwrites this with exact numbers every frame */
  transform: translate(calc(var(--x) * var(--u)), calc(var(--y) * var(--u)));
  will-change: transform;
}

.hanger svg {
  position: absolute;
  top: calc(-14 * var(--u));
  left: calc(-70 * var(--u));
  width: calc(230 * var(--u));
  height: calc(296 * var(--u));
  overflow: visible;
}

.hanger--back svg {
  scale: 0.52;
  transform-origin: calc(70 * var(--u)) calc(14 * var(--u));
}

.hanger--back path {
  fill: none;
  stroke: #86a5c8;
  stroke-width: 6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.hanger__link {
  position: absolute;
  top: calc(40 * var(--u));
  left: calc(-62 * var(--u));
  width: calc(150 * var(--u));
  height: calc(176 * var(--u));
  pointer-events: auto;
}

.hanger__link svg {
  top: calc(-54 * var(--u));
  left: calc(-8 * var(--u));
}

.hanger__link:hover :deep(.chair__sign),
.hanger__link:focus-visible :deep(.chair__sign) {
  transform: rotate(4deg) scale(1.12);
}

.is-still .hut__blink {
  animation-play-state: paused;
}

/* --- Valley station with the LED board ------------------------------------ */

.hut {
  position: absolute;
  z-index: 3;
  top: calc(196 * var(--u));
  left: var(--hut-left);
  width: var(--hut-width);
  height: calc(478 * var(--u));
  display: grid;
  grid-template: auto 1fr / minmax(0, 1fr);
}

.hut__roof {
  position: relative;
  z-index: 1;
  display: block;
  width: calc(100% + 3.5rem);
  height: calc(84 * var(--u));
  margin: 0 -1.75rem calc(-8 * var(--u));
  overflow: visible;
}

.hut__roof path {
  stroke: var(--c-ink);
  stroke-width: 3;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}

/* night-blue timber */
.hut__wall {
  padding: 1rem 1rem 0;
  border: 3px solid var(--c-ink);
  border-bottom: 0;
  background: repeating-linear-gradient(
    90deg,
    var(--c-night-2) 0 calc(1.75rem - 2px),
    #0d1a3b calc(1.75rem - 2px) 1.75rem
  );
  color: #fff;
}

.hut__drift {
  display: none;
}

.hut__sign {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.75rem;
  margin-bottom: 0.7rem;
  padding: 0.35rem 0.7rem 0.4rem;
  border-radius: var(--radius-sign);
  background: #fff;
  color: var(--c-ink);
  line-height: 1.2;
  white-space: nowrap;
}

.hut__name {
  font-weight: 850;
  font-size: 0.95rem;
}

.hut__nr {
  font-size: 0.8rem;
  font-weight: 600;
}

.hut__board {
  padding: 0.75rem 0.9rem 0.65rem;
}

.hut__board dl {
  display: grid;
  gap: 0.18rem;
  font-size: 1.5rem;
}

.hut__board dl div {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
}

.hut__blink {
  animation: led-blink 1.6s steps(1) infinite;
}

@keyframes led-blink {
  80% {
    opacity: 0.3;
  }
}

.hut__status {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-top: 0.55rem;
  padding-top: 0.55rem;
  border-top: 1px solid rgb(255 255 255 / 0.16);
  font-size: 1rem;
}

.hut__status::before {
  content: '';
  width: 0.7rem;
  height: 0.7rem;
  border-radius: 50%;
  background: #57e08a;
  box-shadow: 0 0 0.6rem #57e08a;
}

.hut__status.is-off::before {
  background: #ff5a4d;
  box-shadow: 0 0 0.6rem #ff5a4d;
}

@media (min-width: 1000px) {
  .lift {
    --u: clamp(1px, 0.07vw, max(1.25px, 0.036vw));
    --hut-width: 21rem;
    --hut-left: max(var(--gutter), calc(var(--inset) * 0.35));
    --station: calc(var(--hut-left) + var(--hut-width) / 2);
  }

  .lift__stage {
    margin-top: calc(-70 * var(--u));
  }
}

/* Phones and tablets: a shorter stretch of the line, and the station stands in front of the slope */
@media (max-width: 999px) {
  .lift {
    --cam: 440;
    --cut: 150;
  }

  .lift__head {
    grid-template-columns: minmax(0, 1fr);
  }

  .lift__stage {
    display: grid;
  }

  .scene {
    order: -1;
  }

  .hut {
    position: relative;
    z-index: 5;
    top: auto;
    left: auto;
    width: auto;
    height: auto;
    width: min(100% - 2 * var(--gutter), 25rem);
    margin: calc(-42 * var(--u)) auto 0;
  }

  .hut__roof {
    height: 4.6rem;
    margin-bottom: -0.5rem;
    width: calc(100% + 1.6rem);
    margin-inline: -0.8rem;
  }

  .hut__wall {
    padding: 0.8rem 0.8rem 3.4rem;
  }

  .hut__sign {
    flex-wrap: wrap;
    row-gap: 0;
    padding-inline: 0.6rem;
  }

  .hut__drift {
    display: block;
    position: absolute;
    bottom: -2px;
    left: calc(50% - 50vw);
    width: 100vw;
    height: 2.4rem;
    fill: #fff;
  }

  .hut__drift-line {
    fill: none;
    stroke: var(--c-ink);
    stroke-width: 3;
    vector-effect: non-scaling-stroke;
  }
}
</style>
