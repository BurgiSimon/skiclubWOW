<script setup>
// «Halber Skilift»: the trunk-lift clip as a proper lift installation. The cable comes in from the
// left, runs over the only pylon – and ends there. The clip hangs on it like a carrier and only
// runs when somebody presses «Lift starten»; the LED board follows the clip second by second.
import { computed, onBeforeUnmount, ref } from 'vue'
import AutoVideo from '@/components/AutoVideo.vue'
import LiftSign from './LiftSign.vue'
import { useReducedMotion } from '@/composables/useReducedMotion.js'
import { lit } from '@/utils/led.js'
// Licence plate blurred, sound and metadata removed (see README)
import halberSkilift from '@/assets/media/halber-skilift.mp4'
import halberSkiliftWebm from '@/assets/media/halber-skilift.webm'
import halberSkiliftPoster from '@/assets/media/halber-skilift-poster.jpg?format=webp&quality=80'

const PERSONS_PER_RIDE = 4

const specs = [
  ['Typ', 'Kofferraumlift'],
  ['Antrieb', '1 Peugeot'],
  ['Förderleistung', `${PERSONS_PER_RIDE} Personen pro\u00a0Fahrt`],
  ['Wartezeit', '0 Minuten'],
  ['Betrieb', 'Nur bei Neuschnee'],
  ['Tarif', 'Gratis'],
]

const signs = [
  { type: 'buegel', text: 'Bügel schliessen', note: 'sofern vorhanden' },
  { type: 'spitzen', text: 'Skispitzen hoch', note: 'sonst klemmt’s' },
  { type: 'klappe', text: 'Klappe offen lassen', note: 'die vom Kofferraum' },
  { type: 'verbot', text: 'Bitte nicht nachmachen', note: 'ernst gemeint' },
]

// What the board says while the clip runs; `from` = second in the clip
const RIDE = [
  { from: 0, text: 'Lift kommt', note: 'Bitte hinten anstehen.' },
  { from: 5.2, text: 'Lift fährt ein', note: 'Achtung, er ist grün.' },
  { from: 7, text: 'Klappe offen', note: 'Das gehört so.' },
  { from: 8, text: 'Bergfahrt', note: 'Gut festhalten.' },
]
const MESSAGES = {
  idle: { text: 'Lift steht', note: 'Wartet auf dich.' },
  done: { text: 'Fahrt beendet', note: 'Nächste Fahrt: sofort.' },
  halt: { text: 'Nothalt', note: 'Alle noch im Kofferraum?' },
  fault: { text: 'Störung', note: 'Clip lädt nicht. Netz prüfen, nochmals starten.' },
}
// Short answers to pressing a button that has nothing left to do
const ASIDES = {
  start: { text: 'Nur Geduld', note: 'Er kommt ja schon.' },
  halt: { text: 'Steht schon', note: 'Mehr Halt geht nicht.' },
}
const ASIDE_MS = 1800

const clipRef = ref(null)
const carrierRef = ref(null)
const state = ref('idle') // idle | ride | halt | done | fault
const phase = ref(0)
const aside = ref(null)
const moving = ref(false)
const carried = ref(0)
const reducedMotion = useReducedMotion()
let asideTimer = 0

const message = computed(() => {
  if (aside.value) return aside.value
  return state.value === 'ride' ? RIDE[phase.value] : MESSAGES[state.value]
})

function clearAside() {
  clearTimeout(asideTimer)
  aside.value = null
}

function say(text) {
  clearTimeout(asideTimer)
  aside.value = text
  asideTimer = setTimeout(clearAside, ASIDE_MS)
}

function onStart() {
  // AutoVideo pauses the clip once it has been scrolled away, the ride is not over then
  if (state.value === 'ride' && clipRef.value.playing) return say(ASIDES.start)
  clearAside()
  const resume = ['halt', 'ride'].includes(state.value)
  state.value = 'ride'
  if (!resume) phase.value = 0
  swing()
  if (resume) clipRef.value.play()
  else clipRef.value.restart()
  showClip()
}

/** The carrier gets a jolt when the lift departs */
function swing() {
  if (reducedMotion.value) return
  const angles = [0, -1.6, 1.1, -0.6, 0.3, 0]
  carrierRef.value.animate?.(
    { transform: angles.map((angle) => `rotate(${angle}deg)`) },
    { duration: 2600, easing: 'ease-in-out' },
  )
}

/** On phones the button can be on screen while the clip has already left it */
function showClip() {
  const { top, bottom } = carrierRef.value.getBoundingClientRect()
  if (top >= 0 || bottom > window.innerHeight * 0.62) return
  carrierRef.value.scrollIntoView({
    behavior: reducedMotion.value ? 'auto' : 'smooth',
    block: 'start',
  })
}

function onHalt() {
  if (state.value !== 'ride') return say(ASIDES.halt)
  clearAside()
  state.value = 'halt'
  clipRef.value.pause()
}

function onTime(seconds) {
  const index = RIDE.findLastIndex((step) => seconds >= step.from)
  if (index >= 0 && index !== phase.value) phase.value = index
}

function onEnded() {
  clearAside()
  if (state.value !== 'ride') return
  state.value = 'done'
  carried.value += PERSONS_PER_RIDE
}

function onError() {
  // The clip may already fail while it is being preloaded; nobody has asked for it yet
  if (state.value !== 'ride') return
  clearAside()
  state.value = 'fault'
}

onBeforeUnmount(() => clearTimeout(asideTimer))
</script>

<template>
  <div id="halber-skilift" class="lift" :class="[`is-${state}`, { 'is-moving': moving }]">
    <div class="container lift__grid">
      <div class="lift__head">
        <h3 id="lift-title" v-reveal:title class="lift__title">
          <span>Halber</span> <span>Skilift</span>
        </h3>
        <p v-reveal class="lift__lead">
          Kein Lift im Dorf? Dann bauen wir uns einen&nbsp;– zumindest einen halben. Kollegen samt
          Ski in den Kofferraum, Klappe offen lassen, fertig. Nicht zur Nachahmung empfohlen.
        </p>
      </div>

      <div class="lift__cable" aria-hidden="true">
        <div class="lift__rope">
          <svg v-for="n in 4" :key="n" class="lift__bar" :style="{ '--n': n }" viewBox="0 0 60 92">
            <path d="M30 0V62M6 78Q10 68 30 62Q50 68 54 78" />
            <rect x="22" y="2" width="16" height="24" />
          </svg>
        </div>
      </div>

      <figure ref="carrierRef" class="lift__carrier">
        <span class="lift__hanger" aria-hidden="true" />
        <div class="lift__clip" @click="onStart">
          <AutoVideo
            ref="clipRef"
            :src="halberSkilift"
            :webm="halberSkiliftWebm"
            :poster="halberSkiliftPoster"
            :autoplay="false"
            :loop="false"
            :control="false"
            name="Halber Skilift"
            label="Ein Auto fährt auf einem verschneiten Feldweg vor, zwei Mitglieder sitzen mit ihren Ski im offenen Kofferraum"
            @play="moving = true"
            @pause="moving = false"
            @ended="onEnded"
            @timeupdate="onTime"
            @error="onError"
          />
        </div>
        <figcaption class="lift__caption hand">Bitte einsteigen!</figcaption>
      </figure>

      <div class="lift__pylon">
        <span class="lift__mast" aria-hidden="true" />
        <span class="lift__sheaves" aria-hidden="true"><i /><i /><i /></span>
        <svg class="lift__end" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 3C38 4 74 26 88 74" />
          <path class="lift__fray" d="M88 74l-3 22M88 74l5 20M88 74l12 15" />
        </svg>
        <p class="lift__stop hand">Dört hört er uf.</p>
        <p class="lift__plate">Anlage Nr. <strong>½</strong></p>
      </div>

      <div v-reveal class="cabinet" role="group" aria-labelledby="lift-title">
        <div class="cabinet__screen led-board">
          <ul class="cabinet__lamps" role="list" aria-hidden="true">
            <li class="lamp lamp--go">Betrieb</li>
            <li class="lamp lamp--open">Klappe offen</li>
            <li class="lamp lamp--halt">Halt</li>
          </ul>
          <p class="cabinet__status led" role="status">
            <span class="cabinet__text">{{ message.text }}</span>
            <span class="cabinet__note">{{ message.note }}</span>
          </p>
        </div>

        <div class="cabinet__desk">
          <button type="button" class="start" @click="onStart">
            <span class="start__cap" aria-hidden="true" />
            <span class="start__label">Lift<br />starten</span>
          </button>
          <button type="button" class="halt" @click="onHalt">
            <span class="halt__cap" aria-hidden="true" />
            <span class="halt__label">Nothalt</span>
          </button>
        </div>

        <dl class="cabinet__specs led-board">
          <div v-for="[term, value] in specs" :key="term">
            <dt>{{ term }}</dt>
            <dd class="led">
              <span aria-hidden="true">{{ lit(value) }}</span>
              <span class="visually-hidden">{{ value }}</span>
            </dd>
          </div>
          <div class="cabinet__count">
            <dt>Von dir befördert</dt>
            <dd class="led">
              <span aria-hidden="true">{{ lit(carried) }} Personen</span>
              <span class="visually-hidden">{{ carried }} Personen</span>
            </dd>
          </div>
        </dl>
      </div>

      <ul class="lift__signs" role="list" aria-label="Sicherheitshinweise">
        <li v-for="sign in signs" :key="sign.type">
          <LiftSign :type="sign.type" />
          <p>
            <strong>{{ sign.text }}</strong>
            <span>{{ sign.note }}</span>
          </p>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.lift {
  --pylon: 52px;
  --steel: #c3cfdd;
  --steel-dark: #7f90a8;
  --rope-y: 20px; /* where the cable meets the pylon */
  --hang: 76px; /* cable to clip */
  --end-w: 40px;
  --end-h: 120px;
  position: relative;
  scroll-margin-top: 0.5rem;
}

.lift__grid {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 24rem) var(--pylon);
}

/* --- Heading --- */

.lift__head {
  grid-column: 1 / -1;
  display: grid;
  gap: 1rem;
  margin-bottom: 4rem;
}

.lift__title {
  font-size: clamp(3rem, 14.5vw, 5.8rem);
  font-stretch: 125%;
  font-weight: 900;
  line-height: 0.9;
  letter-spacing: -0.045em;
}

.lift__title span {
  display: block;
}

.lift__lead {
  max-width: 34rem;
  font-size: clamp(1.1rem, 1.5vw, 1.3rem);
  line-height: 1.5;
}

/* --- Cable: comes in from the left edge of the page, with T-bars on it --- */

.lift__cable {
  grid-area: 2 / 1;
  position: relative;
  height: 0;
  margin-right: calc(var(--pylon) / -2);
}

.lift__rope {
  position: absolute;
  top: var(--rope-y);
  right: 0;
  width: calc(100% + max(var(--gutter), (100vw - var(--container)) / 2) + 40px);
  height: 5px;
  background: linear-gradient(#fff, var(--steel-dark));
  transform: rotate(-3deg);
  transform-origin: 100% 50%;
  container-type: inline-size;
}

.lift__bar {
  position: absolute;
  top: 2px;
  left: -17px;
  width: 34px;
  overflow: visible;
  fill: none;
  stroke: #fff;
  stroke-width: 6;
  stroke-linecap: round;
  stroke-linejoin: round;
  transform-origin: 50% 0;
  animation: bar 14s linear calc(var(--n) * -3.5s) infinite;
  animation-play-state: paused;
}

/* spring box */
.lift__bar rect {
  fill: var(--steel);
  stroke-width: 3;
}

.is-moving .lift__bar {
  animation-play-state: running;
}

/* Along the cable, over the pylon, down to the loose end – and off */
@keyframes bar {
  0% {
    transform: translateX(0) rotate(3deg);
  }

  84% {
    transform: translateX(100cqw) rotate(3deg);
  }

  90% {
    transform: translate(calc(100cqw + var(--end-w) * 0.6), calc(var(--end-h) * 0.3)) rotate(-6deg);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.5, 0, 0.9, 0.6);
  }

  96% {
    opacity: 1;
  }

  99%,
  100% {
    transform: translate(calc(100cqw + var(--end-w) * 1.6), calc(var(--end-h) * 1.8)) rotate(75deg);
    opacity: 0;
  }
}

/* --- Carrier: hanger + clip --- */

.lift__carrier {
  grid-area: 2 / 1;
  position: relative;
  z-index: 1;
  padding-top: calc(var(--rope-y) + var(--hang));
  padding-right: 0.9rem;
  transform-origin: 50% calc(var(--rope-y) + 10px);
}

.lift__hanger {
  position: absolute;
  top: calc(var(--rope-y) - 2px);
  bottom: calc(100% - var(--rope-y) - var(--hang) - 2px);
  left: calc(50% - 0.45rem);
  width: 12px;
  height: calc(var(--hang) + 6px);
  margin-left: -6px;
  background: linear-gradient(90deg, #fff, var(--steel) 45%, var(--steel-dark));
}

/* the grip on the cable */
.lift__hanger::before {
  content: '';
  position: absolute;
  top: 0;
  left: 50%;
  width: 46px;
  height: 24px;
  border-radius: var(--radius-sign);
  background: var(--c-yellow);
  box-shadow: inset 0 -5px 0 rgb(11 16 32 / 0.25);
  transform: translateX(-50%) rotate(-3deg);
}

/* the yoke that holds the clip */
.lift__hanger::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 50%;
  width: min(46vw, 260px);
  height: 12px;
  background: var(--steel);
  box-shadow: inset 0 -4px 0 var(--steel-dark);
  transform: translateX(-50%);
}

.lift__clip {
  position: relative;
  aspect-ratio: 480 / 848;
  border: 6px solid #fff;
  box-shadow: 0 40px 60px -40px rgb(5 12 36 / 0.75);
  cursor: pointer;
}

.lift__caption {
  position: absolute;
  right: calc(0.9rem - 6px);
  bottom: 0.4em;
  left: 6px;
  z-index: 2;
  padding-inline: 0.5rem;
  font-size: min(2.1rem, 8.6vw);
  color: #fff;
  text-align: center;
  white-space: nowrap;
  text-shadow:
    0 0 3px rgb(5 12 36 / 0.75),
    0 1px 12px rgb(5 12 36 / 0.85);
  transform: rotate(-3deg);
  pointer-events: none;
}

/* --- The only pylon --- */

.lift__pylon {
  grid-area: 2 / 2;
  position: relative;
}

.lift__mast {
  position: absolute;
  top: calc(var(--rope-y) - 6px);
  bottom: -8rem; /* stands in the snow of the block below */
  left: 50%;
  width: 22px;
  margin-left: -11px;
  background: linear-gradient(90deg, #fff, var(--steel) 40%, var(--steel-dark));
}

.lift__sheaves {
  position: absolute;
  top: calc(var(--rope-y) + 3px);
  left: 50%;
  z-index: 1;
  display: flex;
  gap: 3px;
  transform: translateX(-50%);
}

.lift__sheaves i {
  width: 15px;
  aspect-ratio: 1;
  border: 4px solid var(--c-ink);
  border-radius: 50%;
  background: var(--c-yellow);
}

.lift__end {
  position: absolute;
  top: calc(var(--rope-y) - 1px);
  left: 50%;
  width: var(--end-w);
  height: var(--end-h);
  overflow: visible;
  fill: none;
  stroke: #fff;
}

.lift__end path {
  stroke-width: 5;
  vector-effect: non-scaling-stroke;
}

.lift__end .lift__fray {
  stroke-width: 2;
}

.lift__stop {
  position: absolute;
  right: 0;
  bottom: calc(100% - var(--rope-y) + 0.9rem);
  font-size: 1.7rem;
  white-space: nowrap;
  transform: rotate(-3deg);
}

.lift__plate {
  position: absolute;
  top: 190px;
  left: 50%;
  z-index: 1;
  display: grid;
  width: 62px;
  padding: 0.4rem 0.2rem 0.3rem;
  border-radius: var(--radius-sign);
  background: #fff;
  color: var(--c-ink);
  font-size: 0.8rem;
  font-weight: 700;
  line-height: 1.1;
  text-align: center;
  box-shadow: var(--shadow-1);
  transform: translateX(-50%);
}

.lift__plate strong {
  font-size: 2.6rem;
  font-weight: 900;
  line-height: 1;
}

/* --- Control cabinet --- */

.cabinet {
  grid-column: 1 / -1;
  position: relative;
  z-index: 2;
  display: grid;
  container-type: inline-size;
  gap: 8px;
  padding: 8px;
  border-radius: 8px;
  background: #e8eef5;
  box-shadow:
    inset 0 2px 0 #fff,
    inset 0 -3px 0 #a9b8cb,
    0 40px 60px -36px rgb(5 12 36 / 0.7);
}

.cabinet__screen {
  padding: 0.85rem 1rem 1rem;
}

.cabinet__lamps {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem 1rem;
}

.lamp {
  --lamp: var(--c-led);
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: #cfd6e2;
  font-size: 0.9rem;
  font-weight: 600;
}

.lamp::before {
  content: '';
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--lamp) 22%, #000);
}

.lamp--go {
  --lamp: #35e07a;
}

.lamp--halt {
  --lamp: #ff4a3d;
}

/* The trunk is always open, so that lamp is always on */
.lamp--open::before,
.is-ride .lamp--go::before,
.is-idle .lamp--halt::before,
.is-halt .lamp--halt::before,
.is-done .lamp--halt::before,
.is-fault .lamp--halt::before {
  background: var(--lamp);
  box-shadow: 0 0 10px 1px var(--lamp);
}

.cabinet__status {
  display: grid;
  margin-top: 0.7rem;
}

.cabinet__text {
  font-size: clamp(1.7rem, 10.2cqi, 3.1rem);
  line-height: 1.05;
  white-space: nowrap;
}

.cabinet__note {
  min-height: 1.15em;
  margin-top: 0.35rem;
  font-size: 1.1rem;
}

.cabinet__desk {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.5rem;
  padding: 0.9rem 0.9rem 1rem;
  border-radius: var(--radius-sign);
  background: var(--c-yellow);
  color: var(--c-ink);
}

.start,
.halt {
  border: 0;
  background: none;
  color: inherit;
  text-align: left;
  -webkit-tap-highlight-color: transparent;
}

.cabinet .start:focus-visible,
.cabinet .halt:focus-visible {
  outline-color: var(--c-ink);
}

.start {
  display: flex;
  align-items: center;
  gap: clamp(0.7rem, 3cqi, 1.2rem);
  padding: 0.25rem;
}

.start__label {
  font-size: clamp(1.2rem, 6.3cqi, 2.1rem);
  font-stretch: 125%;
  font-weight: 900;
  line-height: 0.95;
  letter-spacing: -0.035em;
}

.start__cap,
.halt__cap {
  position: relative;
  flex: none;
  border-radius: 50%;
}

/* cap in its black collar; the cap itself is the ::after and moves down when pressed */
.start__cap {
  width: clamp(72px, 25cqi, 108px);
  aspect-ratio: 1;
  background: var(--c-ink);
}

.halt__cap {
  width: 58px;
  aspect-ratio: 1;
  background: var(--c-ink);
}

.start__cap::after,
.halt__cap::after {
  content: '';
  position: absolute;
  inset: 9%;
  border-radius: 50%;
  background: #12a150;
  box-shadow:
    inset 0 5px 0 rgb(255 255 255 / 0.35),
    0 7px 0 #0a5e2e;
  transform: translateY(-7px);
  transition:
    transform 0.12s ease-out,
    box-shadow 0.12s ease-out,
    background-color 0.2s;
}

.halt__cap::after {
  background: var(--c-red);
  box-shadow:
    inset 0 4px 0 rgb(255 255 255 / 0.3),
    0 6px 0 #7d0f0a;
}

.start:hover .start__cap::after {
  background: #16b85c;
}

.halt:hover .halt__cap::after {
  background: #f4352b;
}

.start:active .start__cap::after,
.halt:active .halt__cap::after,
.is-ride .start__cap::after {
  transform: none;
  box-shadow:
    inset 0 5px 0 rgb(255 255 255 / 0.25),
    0 0 0 #0a5e2e;
}

/* lit from inside while the lift is running */
.is-ride .start__cap::after {
  background: #35e07a;
  box-shadow: 0 0 26px 4px rgb(53 224 122 / 0.85);
}

/* waiting lift: three quiet rings say «press me» once the cabinet has come into view */
.start__cap::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 3px solid var(--c-ink);
  border-radius: 50%;
  opacity: 0;
}

.is-idle .cabinet:not([data-reveal]) .start__cap::before,
.is-idle .cabinet.is-revealed .start__cap::before {
  animation: ping 1.6s var(--ease-out) 0.7s 3;
}

@keyframes ping {
  from {
    opacity: 0.7;
  }

  60%,
  to {
    opacity: 0;
    transform: scale(1.35);
  }
}

.halt {
  display: grid;
  justify-items: center;
  gap: 0.4rem;
  min-width: 72px;
  padding: 0.35rem 0.25rem 0.1rem;
}

.halt__label {
  font-size: 0.95rem;
  font-weight: 750;
  line-height: 1;
}

.cabinet__specs {
  display: grid;
  padding: 0.6rem 1rem 0.75rem;
}

.cabinet__specs div {
  display: grid;
  grid-template-columns: minmax(0, 6.5rem) minmax(0, 1fr);
  align-items: baseline;
  gap: 0.5rem;
  padding-block: 0.42rem;
  border-top: 1px solid rgb(255 255 255 / 0.1);
}

.cabinet__specs div:first-child {
  border-top: 0;
}

.cabinet__specs dt {
  color: #cfd6e2;
  font-size: 0.95rem;
  line-height: 1.25;
}

.cabinet__specs dd {
  font-size: clamp(0.95rem, 5.4cqi, 1.08rem);
}

@container (min-width: 380px) {
  .cabinet__specs div {
    grid-template-columns: minmax(0, 8.8rem) minmax(0, 1fr);
  }

  .cabinet__specs dd {
    font-size: 1.15rem;
  }
}

/* --- Signs --- */

.lift__signs {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.5rem 0.75rem;
  margin: 1.25rem 0 0;
  padding: 1.25rem 0.75rem;
  border-radius: var(--radius-sign);
  background: #fff;
  color: var(--c-ink);
}

.lift__signs li {
  display: grid;
  justify-items: center;
  align-content: start;
  gap: 0.6rem;
  text-align: center;
}

.lift__signs .lift-sign {
  width: 104px;
}

.lift__signs p {
  display: grid;
  gap: 0.15rem;
  font-size: 0.9rem;
  line-height: 1.15;
}

.lift__signs strong {
  font-size: 1rem;
  font-weight: 800;
}

@media (min-width: 640px) {
  .lift {
    --pylon: clamp(64px, 9vw, 104px);
    --rope-y: 34px;
    --hang: clamp(84px, 9vw, 122px);
    --end-w: clamp(110px, 12vw, 160px);
    --end-h: clamp(84px, 8vw, 112px);
  }

  .lift__grid {
    grid-template-columns: minmax(0, 42fr) var(--pylon) minmax(0, 54fr);
    grid-template-rows: auto 1fr auto;
  }

  .lift__cable,
  .lift__carrier {
    grid-area: 1 / 1 / 3 / 2;
  }

  .lift__carrier {
    align-self: start;
    padding-right: 0;
  }

  .lift__hanger {
    left: 50%;
  }

  .lift__hanger::after {
    width: min(20vw, 260px);
  }

  .lift__caption {
    right: 6px;
    font-size: clamp(1.7rem, 3.4vw, 3rem);
  }

  .lift__bar {
    --w: clamp(36px, 3.7vw, 52px);
    left: calc(var(--w) / -2);
    width: var(--w);
  }

  .lift__pylon {
    grid-area: 1 / 2 / 3 / 3;
  }

  .lift__mast {
    width: 30px;
    margin-left: -15px;
  }

  .lift__sheaves i {
    width: 22px;
    border-width: 5px;
  }

  .lift__stop {
    right: auto;
    bottom: auto;
    left: calc(50% + var(--end-w) * 1.05);
    top: calc(var(--rope-y) + 6px);
    font-size: clamp(1.8rem, 2.8vw, 2.5rem);
  }

  .lift__plate {
    top: calc(var(--rope-y) + 46px);
    width: clamp(72px, 8vw, 92px);
    font-size: clamp(0.8rem, 1.1vw, 0.9rem);
  }

  .lift__plate strong {
    font-size: clamp(2.6rem, 4.2vw, 3.2rem);
  }

  .lift__head {
    grid-area: 1 / 3;
    gap: 1.1rem;
    margin: calc(var(--rope-y) + var(--end-h) + 1.25rem) 0 1.75rem;
  }

  .lift__title {
    font-size: clamp(3rem, 6.3vw, 5.8rem);
  }

  .cabinet {
    grid-area: 2 / 3;
    align-self: start;
  }

  .lift__signs {
    z-index: 1;
    grid-row: 3;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    margin-top: 2rem;
  }
}

@media (min-width: 900px) {
  .lift__grid {
    grid-template-columns: minmax(0, 46fr) var(--pylon) minmax(0, 50fr);
  }
}

/* Room for the signs on the mast itself */
@media (min-width: 1160px) {
  .lift {
    --pylon: clamp(160px, 14vw, 184px);
  }

  .lift__grid {
    grid-template-columns: minmax(0, 40fr) var(--pylon) minmax(0, 52fr);
  }

  .lift__signs {
    grid-area: 1 / 2 / 3 / 3;
    align-self: start;
    justify-self: center;
    grid-template-columns: 1fr;
    gap: 0.75rem;
    width: calc(100% - 44px);
    margin-top: calc(var(--rope-y) + 160px);
    padding: 0;
    background: none;
  }

  /* one plate each, bolted to the mast */
  .lift__signs li {
    padding: 0.6rem 0.4rem 0.7rem;
    border-radius: var(--radius-sign);
    background: #fff;
    box-shadow: var(--shadow-1);
  }

  .lift__signs .lift-sign {
    width: 72%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .lift__bar {
    animation: none !important;
    transform: translateX(calc(var(--n) * 22cqw)) rotate(3deg);
  }
}
</style>
