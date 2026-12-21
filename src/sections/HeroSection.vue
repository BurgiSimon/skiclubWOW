<script setup>
// First light on the summit. The headline stands in the sky *behind* the mountain (the canvas is
// transparent above the ridge); at the bottom everything sinks into the fog of the Mittelland,
// which is also the snow the next section starts with.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { club } from '@/data/club.js'
import { events } from '@/data/events.js'
import { useNow } from '@/composables/useNow.js'
import { useReducedMotion } from '@/composables/useReducedMotion.js'
import { useRuns, useTerrain } from '@/composables/useTerrain.js'
import { clamp, easeOut, lerp } from '@/terrain/math.js'
import MotionToggle from '@/terrain/MotionToggle.vue'
import { countdownLabel, dateParts, daysUntil, splitByDate } from '@/utils/date.js'
import { lit } from '@/utils/led.js'
import fallback from '@/assets/terrain/dawn.webp'

const now = useNow()
const reducedMotion = useReducedMotion()

const upcoming = computed(() => splitByDate(events, now.value).upcoming)
const nextEvent = computed(() => upcoming.value[0] ?? null)
const nextDate = computed(() => {
  const { weekday, numeric } = dateParts(nextEvent.value.date)
  return `${weekday} ${numeric}`
})
const countdown = computed(() => countdownLabel(daysUntil(nextEvent.value.date, now.value)))
/** The next one a visitor can join, if the very next one is for members only. */
const nextPublic = computed(() =>
  nextEvent.value.public ? null : upcoming.value.find((event) => event.public),
)
const agendaYear = Math.max(...events.map((event) => Number(event.date.slice(0, 4))))

/* --- mountain --- */

const heroRef = ref(null)
const canvasRef = ref(null)
const { runs, mainRun } = useRuns(now)

const SUNRISE = 5.5 // seconds from blue hour to first light, once
const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
let scroll = 0 // 0 at the top … 1 when the hero has left the screen
let aspect = 1.6
let sunrise = 0

function view(time, delta) {
  sunrise = delta ? Math.min(1, sunrise + delta / SUNRISE) : 1
  const ease = 1 - Math.pow(0.03, delta)
  pointer.x += (pointer.tx - pointer.x) * ease
  pointer.y += (pointer.ty - pointer.y) * ease
  // portrait screens: step back and look straight at the summit
  const narrow = clamp((1.45 - aspect) / 0.95, 0, 1)
  const sun = lerp(0.015, 0.15, easeOut(sunrise)) + scroll * 0.5
  const day = clamp((sun - 0.12) / 0.5, 0, 1)
  return {
    camera: {
      target: [lerp(-0.25, -0.09, narrow), lerp(0.405, 0.4, narrow) - scroll * 0.12, -0.16],
      distance: lerp(2.0, 2.7, narrow) - scroll * 0.35,
      azimuth: pointer.x * 3.2 + Math.sin(time * 0.06) * 0.8,
      elevation: 7.5 + pointer.y * 1.4 + scroll * 7,
      fov: 32,
    },
    sun,
    fog: [lerp(0.8, 0.86, day), lerp(0.6, 0.91, day), lerp(0.66, 0.97, day)],
    fogRange: [1.9, 4.4],
    snow: time ? 1 : 0.35, // fewer flakes in a picture that never moved
    skierRun: mainRun.value,
    time: time + 40,
  }
}

const { status, calm, invalidate } = useTerrain(canvasRef, {
  runs: () => runs.value,
  view,
  margin: '0px',
})

function onPointer(event) {
  if (event.pointerType === 'touch') return
  pointer.tx = event.clientX / window.innerWidth - 0.5
  pointer.ty = event.clientY / window.innerHeight - 0.5
}

function measure() {
  const el = heroRef.value
  if (!el) return
  scroll = clamp(window.scrollY / Math.max(1, el.offsetHeight), 0, 1)
  // no canvas once the still picture has replaced it
  const canvas = canvasRef.value
  if (canvas) aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight)
  // the headline sinks behind the ridge while you ski off
  el.style.setProperty('--scroll', reducedMotion.value ? 0 : scroll.toFixed(4))
  invalidate()
}

onMounted(() => {
  measure()
  window.addEventListener('scroll', measure, { passive: true })
  window.addEventListener('resize', measure, { passive: true })
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', measure)
  window.removeEventListener('resize', measure)
})
</script>

<template>
  <section
    id="start"
    ref="heroRef"
    class="hero"
    :class="`is-${status}`"
    aria-labelledby="hero-title"
    @pointermove.passive="onPointer"
  >
    <div class="hero__sky" aria-hidden="true" />

    <h1 id="hero-title" class="hero__title container" lang="gsw">
      <span class="visually-hidden">Skiclub Kestenholz: </span>
      <span class="hero__line"><span>Mir </span><span>fahre </span></span>
      <span class="hero__line">Ski.</span>
      <span class="visually-hidden"> Meischtens.</span>
    </h1>

    <img
      v-if="status === 'failed'"
      class="hero__mountain hero__mountain--still"
      :src="fallback"
      width="1600"
      height="900"
      alt=""
    />
    <canvas v-else ref="canvasRef" class="hero__mountain" aria-hidden="true" />

    <p class="hero__scribble hand" aria-hidden="true">meischtens.</p>

    <div class="hero__foot container">
      <div class="hero__copy">
        <p class="hero__lead">
          {{ club.members }} Kollegen aus Chestehouz. Wir organisieren Skitage, Feste und einen
          legendären Jass – mit mehr Plausch als Ehrgeiz.
        </p>
        <div class="hero__ctas">
          <a class="btn btn--red btn--arrow" href="#agenda">Agenda {{ agendaYear }}</a>
          <a class="btn btn--ghost-dark" href="#mitmachen">Mitmachen</a>
        </div>
      </div>

      <a v-if="nextEvent" class="hero__board" href="#agenda">
        <span class="hero__board-panel led-board">
          <span class="hero__board-label">Nächster Anlass</span>
          <span class="hero__board-title led">{{ nextEvent.title }}</span>
          <span class="visually-hidden">{{ nextDate }}, {{ countdown }}</span>
          <span class="hero__board-row led" aria-hidden="true">
            <span>{{ lit(nextDate) }}</span>
            <span>{{ lit(countdown) }}</span>
          </span>
          <span v-if="!nextEvent.public" class="hero__board-note">
            <span>Interner Anlass für Mitglieder</span>
            <span v-if="nextPublic">
              Für alle: {{ nextPublic.title }}, {{ dateParts(nextPublic.date).numeric }}
            </span>
          </span>
        </span>
      </a>

      <MotionToggle v-if="status === 'ready' && !calm" class="hero__motion" />
    </div>
  </section>
</template>

<style scoped>
.hero {
  --title: clamp(5rem, 14.6vw, 15.5rem);
  --scroll: 0;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  /* keeps the text below the headline however short the window is */
  padding-top: calc(var(--header-h) + var(--title) * 1.95 + 5rem);
  min-height: 100vh;
  min-height: max(100svh, 40rem);
  overflow: hidden;
  isolation: isolate;
  background: var(--c-snow);
}

.hero__sky {
  position: absolute;
  inset: 0;
  z-index: -3;
  background:
    radial-gradient(60% 42% at 88% 62%, rgb(255 214 160 / 0.95), rgb(255 176 138 / 0) 70%),
    linear-gradient(#10275a 0%, #2b4c93 26%, #8d7cab 46%, #f2a78f 62%, #ffd9b8 76%);
}

/* the day comes up while the page scrolls */
.hero__sky::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(#2f78d3, #9cc6ee 60%, #dcebf8);
  opacity: calc(var(--scroll) * 1.25);
}

.hero__title {
  position: absolute;
  inset: calc(var(--header-h) + clamp(0.5rem, 2.4vh, 2rem)) 0 auto;
  z-index: -2;
  display: grid;
  color: #fff;
  font-size: var(--title);
  font-stretch: 125%;
  font-weight: 900;
  line-height: 0.82;
  letter-spacing: -0.05em;
  transform: translateY(calc(var(--scroll) * 46vh));
}

.hero__line {
  display: block;
  margin-left: -0.05em;
  white-space: nowrap;
}

.hero__mountain {
  position: absolute;
  inset: 0;
  z-index: -1;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

canvas.hero__mountain {
  opacity: 0;
  transform: translateY(7%);
  transition:
    opacity 0.9s ease,
    transform 1.8s cubic-bezier(0.16, 1, 0.3, 1);
}

.is-ready canvas.hero__mountain {
  opacity: 1;
  transform: none;
}

.hero__mountain--still {
  object-fit: cover;
  object-position: 50% 100%;
}

.hero__scribble {
  position: absolute;
  top: calc(var(--header-h) + clamp(0.5rem, 2.4vh, 2rem) + var(--title) * 1.24);
  left: calc(
    max(0px, (100vw - var(--container)) / 2 - var(--gutter)) + var(--gutter) + var(--title) * 2.28
  );
  font-size: calc(var(--title) * 0.42);
  color: var(--c-yellow);
  line-height: 1;
  text-shadow: 0 2px 18px rgb(16 39 90 / 0.45);
  transform: rotate(-7deg) translateY(calc(var(--scroll) * 20vh));
  transform-origin: left center;
  animation: scribble 0.9s cubic-bezier(0.5, 0, 0.3, 1) 1.1s backwards;
}

@keyframes scribble {
  from {
    clip-path: inset(-20% 100% -30% 0);
  }
  to {
    clip-path: inset(-20% -5% -30% 0);
  }
}

/* Hochnebel: grows out of the text block, so the words always stand on white */
.hero__foot::before {
  content: '';
  position: absolute;
  inset: calc(-1 * clamp(9rem, 22vh, 15rem)) -50vw 0;
  z-index: -1;
  background: linear-gradient(
    rgb(244 248 252 / 0),
    rgb(244 248 252 / 0.42) clamp(5rem, 13vh, 9rem),
    rgb(244 248 252 / 0.9) clamp(9rem, 22vh, 15rem),
    var(--c-snow) 72%
  );
  pointer-events: none;
}

.hero__foot {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 1.5rem clamp(2rem, 6vw, 6rem);
  padding-bottom: clamp(3.5rem, 8vh, 6rem);
}

.hero__copy {
  display: grid;
  gap: 1.4rem;
}

.hero__lead {
  max-width: 33rem;
  font-size: clamp(1.15rem, 1.65vw, 1.45rem);
  font-weight: 550;
  line-height: 1.4;
}

.hero__ctas {
  display: flex;
  flex-wrap: wrap;
  gap: 0.9rem 1.2rem;
}

/* The next event on a board that stands in the snow on two posts */
.hero__board {
  position: relative;
  display: block;
  width: min(100%, 25rem);
  margin-bottom: -0.5rem;
  padding-bottom: 2.6rem;
  text-decoration: none;
}

.hero__board::before,
.hero__board::after {
  content: '';
  position: absolute;
  bottom: 0;
  z-index: -1;
  width: 9px;
  height: 3.4rem;
  background: linear-gradient(90deg, #39424f, #8a96a6 45%, #39424f);
}

.hero__board::before {
  left: 14%;
}

.hero__board::after {
  right: 14%;
}

.hero__board-panel {
  display: grid;
  gap: 0.35rem;
  padding: 1rem 1.25rem 1.05rem;
  transition: transform 0.35s var(--ease-spring);
}

.hero__board:hover .hero__board-panel {
  transform: translateY(-4px);
}

.hero__board-label {
  font-size: 0.86rem;
  font-weight: 700;
  color: #fff;
}

.hero__board-title {
  font-size: clamp(1.7rem, 2.6vw, 2.3rem);
  line-height: 1;
}

.hero__board-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0 1.5rem;
  font-size: 1.12rem;
}

.hero__board-note {
  display: grid;
  font-size: 0.86rem;
  line-height: 1.45;
  color: var(--c-muted-on-dark);
}

.hero__motion {
  position: absolute;
  right: calc(var(--gutter) - 4px);
  bottom: 0.5rem;
}

/* Portrait: three lines of headline, as big as the screen allows */
@media (orientation: portrait) {
  .hero {
    --title: min(28.5vw, 17svh);
    padding-top: calc(var(--header-h) + var(--title) * 2.6 + 9.5rem);
  }

  .hero__line span {
    display: block;
  }

  .hero__scribble {
    top: calc(var(--header-h) + clamp(0.5rem, 2.4vh, 2rem) + var(--title) * 2.62);
    left: calc(var(--gutter) + var(--title) * 0.68);
    font-size: calc(var(--title) * 0.44);
  }
}

/* The blue reaches further down, so that the handwriting has something dark behind it */
@media (orientation: portrait), (max-height: 540px) {
  .hero__sky {
    background: linear-gradient(#10275a 0%, #2b4c93 32%, #5c5f9f 50%, #c98a9d 60%, #ffd9b8 72%);
  }

  .hero__scribble {
    text-shadow:
      0 0 0.12em rgb(16 39 90 / 0.7),
      0 2px 18px rgb(16 39 90 / 0.45);
  }
}

/* Phones: headline, mountain, text, both buttons and the board share the first screen */
@media (max-width: 767px) and (orientation: portrait) {
  .hero {
    --title: min(28.5vw, 14svh);
    padding-top: calc(var(--header-h) + var(--title) * 2.6 + clamp(3rem, 9svh, 9.5rem));
    min-height: 100svh;
  }

  .hero__foot {
    grid-template-columns: 1fr;
    gap: 1rem;
    padding-bottom: 0.5rem;
  }

  .hero__foot::before {
    top: -8svh;
    background: linear-gradient(
      rgb(244 248 252 / 0),
      rgb(244 248 252 / 0.55) 4.5svh,
      rgb(244 248 252 / 0.93) 8svh,
      var(--c-snow) 60%
    );
  }

  .hero__copy {
    gap: 0.9rem;
  }

  .hero__board {
    padding-bottom: 0.75rem;
  }

  /* on the mountain, just above the text */
  .hero__motion {
    top: -3.1rem;
    bottom: auto;
  }
}

@media (max-width: 389px) {
  .hero__board-row {
    column-gap: 1rem;
    font-size: 1.04rem;
  }
}

/* Tablets: smaller, so that «Ski.» stands free above the summit */
@media (min-width: 600px) and (orientation: portrait) {
  .hero {
    --title: min(24vw, 13svh);
  }
}

/* Landscape phones: everything one size smaller, so that the buttons are on the first screen */
@media (max-height: 540px) and (orientation: landscape) {
  .hero {
    --title: min(11vw, 26vh);
    padding-top: calc(var(--header-h) + var(--title) * 1.7 + 1.5rem);
    min-height: 100svh;
  }

  .hero__foot {
    align-items: start;
    gap: 1rem 1.25rem;
    padding-bottom: 1rem;
  }

  .hero__foot::before {
    top: -2.5rem;
    background: linear-gradient(
      rgb(244 248 252 / 0),
      rgb(244 248 252 / 0.55) 1.4rem,
      rgb(244 248 252 / 0.93) 2.5rem,
      var(--c-snow) 60%
    );
  }

  .hero__copy {
    gap: 0.9rem;
  }

  .hero__lead {
    font-size: 1.02rem;
  }

  .hero__ctas {
    column-gap: 0.75rem;
  }

  .hero__board {
    width: clamp(17rem, 40vw, 23rem);
    padding-bottom: 0.75rem;
  }

  .hero__board-panel {
    gap: 0.25rem;
    padding: 0.7rem 1rem 0.75rem;
  }

  .hero__motion {
    top: -3.1rem;
    bottom: auto;
  }
}
</style>
