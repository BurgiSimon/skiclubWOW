<script setup>
// LED ticker below the hero, mounted on the club's black perimeter banner («Bande»).
//
// It behaves like the real thing: Doto is a 5×7 dot-matrix font whose dots sit exactly 0.1em
// apart, so the board has unlit dots on the same raster and the text advances dot by dot
// (steps()) instead of gliding. Everything on the strip is a multiple of 0.1em wide, which also
// means its length is known without measuring – the loop is seamless from the first frame.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import BootIcon from '@/components/brand/BootIcon.vue'
import BrandWordmark from '@/components/brand/BrandWordmark.vue'
import { useNow } from '@/composables/useNow.js'
import { club } from '@/data/club.js'
import { events } from '@/data/events.js'
import { BOTTOM_M, TOP_M } from '@/terrain/constants.js'
import { countdownLabel, dateParts, daysUntil, splitByDate, toISODate } from '@/utils/date.js'
import { lit } from '@/utils/led.js'

const DOTS_PER_SECOND = 32
const DOTS_PER_CHAR = 6
const DOTS_PER_GAP = 21

const now = useNow()

const messages = computed(() => {
  const { upcoming } = splitByDate(events, now.value)
  const next = upcoming[0]
  const nextPublic = upcoming.find((event) => event.public)
  const countdown = (event) => countdownLabel(daysUntil(event.date, now.value))

  return [
    `Pistenbericht ${club.dialectName}, ${dateParts(toISODate(now.value)).numeric}`,
    'Schneehöhe Kestenholz: bitte aus dem Fenster schauen',
    'Lifte offen: 0 von 0',
    'Halber Skilift: nur bei Neuschnee',
    next && `Nächster Anlass: ${next.title}${next.public ? '' : ' (intern)'}. ${countdown(next)}`,
    nextPublic && nextPublic !== next && `${nextPublic.title}. ${countdown(nextPublic)}`,
    `Saison ${club.season}: 2–3 Skitage, 0 Rennen`,
    'Freie Plätze im Verein: 1',
    `Talabfahrt: offen. Start ${TOP_M} m, Ziel ${club.dialectName} ${BOTTOM_M} m, einfach weiterscrollen`,
  ].filter(Boolean)
})

const dots = computed(() =>
  messages.value.reduce((sum, text) => sum + text.length * DOTS_PER_CHAR + DOTS_PER_GAP, 0),
)

// 7×7 snowflake between two messages, drawn on the same raster (each dot is a round line cap)
const FLAKE = ['0001000', '0101010', '0011100', '1110111', '0011100', '0101010', '0001000']
  .flatMap((row, y) => [...row].map((on, x) => (on === '1' ? `M${x + 0.5} ${y + 0.5}h0` : '')))
  .join('')

const paused = ref(false)
const inView = ref(false)
const windowRef = ref(null)
let observer = null

onMounted(() => {
  observer = new IntersectionObserver((entries) => {
    inView.value = entries.at(-1).isIntersecting
  })
  observer.observe(windowRef.value)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <section class="ticker" aria-label="Pistenbericht">
    <ul class="visually-hidden">
      <li v-for="text in messages" :key="text">{{ text }}</li>
    </ul>

    <div class="ticker__board">
      <div class="ticker__bande" aria-hidden="true">
        <BootIcon class="ticker__boot" />
        <BrandWordmark class="ticker__wordmark" />
      </div>

      <button type="button" class="ticker__toggle" @click="paused = !paused">
        <AppIcon :name="paused ? 'play' : 'pause'" />
        <span class="visually-hidden">
          {{ paused ? 'Laufschrift weiterlaufen lassen' : 'Laufschrift anhalten' }}
        </span>
      </button>

      <!-- One copy is ~7000 px long, so two of them always cover the window -->
      <div ref="windowRef" class="ticker__window led" aria-hidden="true">
        <div
          class="ticker__track"
          :class="{ 'is-running': inView && !paused }"
          :style="{
            '--dots': dots,
            animationDuration: `${dots / DOTS_PER_SECOND}s`,
            animationTimingFunction: `steps(${dots})`,
          }"
        >
          <span v-for="copy in 2" :key="copy" class="ticker__copy">
            <span v-for="text in messages" :key="text" class="ticker__message">
              <span class="ticker__text" :style="{ '--chars': text.length }">{{ lit(text) }}</span>
              <svg class="ticker__flake" viewBox="0 0 7 7">
                <path :d="FLAKE" />
              </svg>
            </span>
          </span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ticker {
  position: relative;
  padding-top: 1.25rem;
  background: var(--c-snow);
}

.ticker__board {
  position: relative;
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  padding: 12px 0;
  background: #000;
  color: #fff;
  /* aluminium rails above and below */
  border-block: 5px solid #8b98a8;
  border-top-color: #b9c4d0;
  box-shadow:
    inset 0 2px 0 #3c4550,
    inset 0 -2px 0 #3c4550,
    0 1px 0 #5b6673,
    0 26px 34px -18px rgb(18 58 120 / 0.45);
}

/* Nobody wiped the snow off the top edge */
.ticker__board::before {
  content: '';
  position: absolute;
  inset: -9px 0 auto;
  z-index: 2;
  height: 26px;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='720' height='26' viewBox='0 0 720 26'%3E%3Cpath fill='%23b4cbe3' d='M0 0h720v14c-22 0-34-5-58-4s-32 12-60 12-38-9-66-9-30 5-52 4-34-9-62-9-40 12-70 13-44-10-70-10-34 6-58 6-38-8-64-8-34 9-58 9S30 14 0 14z'/%3E%3Cpath fill='%23f4f8fc' d='M0 0h720v11c-22 0-34-5-58-4s-32 11-60 11-38-9-66-9-30 5-52 4-34-9-62-9-40 11-70 12-44-9-70-9-34 5-58 5-38-7-64-7-34 9-58 9S30 11 0 11z'/%3E%3C/svg%3E")
    0 0 / 720px 26px repeat-x;
  pointer-events: none;
}

.ticker__bande {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.35rem 0 0.35rem var(--gutter);
}

.ticker__boot {
  flex: none;
  width: 2.6rem;
  height: 2.6rem;
}

.ticker__wordmark {
  height: auto;
  width: min(100%, 12.5rem);
}

.ticker__toggle {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  margin-right: calc(var(--gutter) - 6px);
  padding: 0;
  border: 0;
  border-radius: var(--radius-sign);
  background: none;
  color: var(--c-led);
  font-size: 1.3rem;
}

.ticker__toggle::before {
  content: '';
  grid-area: 1 / 1;
  width: 40px;
  height: 40px;
  border-radius: var(--radius-sign);
  background: linear-gradient(#2b313a, #181c22);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.22),
    0 2px 0 #06080b;
  transition: background-color 0.2s;
}

.ticker__toggle:hover::before {
  background: linear-gradient(#3a424d, #21262e);
}

.ticker__toggle:active::before {
  translate: 0 1px;
}

.ticker__toggle:focus-visible {
  outline-color: var(--c-led);
  outline-offset: -2px;
}

.ticker__toggle .app-icon {
  position: relative;
  grid-area: 1 / 1;
}

/* 13 rows of dots: seven for the capitals, three spare above and below */
.ticker__window {
  grid-column: 1 / -1;
  position: relative;
  overflow: hidden;
  height: 1.3em;
  font-size: 1.875rem;
  line-height: 1.3em;
  background: radial-gradient(circle, #33270f 0 0.034em, transparent 0.046em) 0 0 / 0.1em 0.1em
    #07080a;
  box-shadow: 0 0 0 4px #15181d;
  white-space: pre;
}

.ticker__window::after {
  content: '';
  position: absolute;
  inset: 0;
  box-shadow: inset 0 0 1.4rem rgb(0 0 0 / 0.85);
}

.ticker__track {
  display: flex;
  width: max-content;
  animation: ticker linear infinite paused;
}

.ticker__track.is-running {
  animation-play-state: running;
}

@keyframes ticker {
  to {
    transform: translate3d(calc(var(--dots) * -0.1em), 0, 0);
  }
}

.ticker__copy {
  display: flex;
  flex: none;
  width: calc(var(--dots) * 0.1em);
}

.ticker__message {
  display: flex;
  flex: none;
}

/* Fixed, so that the loop closes even if a fallback font with other widths steps in */
.ticker__text {
  flex: none;
  width: calc(var(--chars) * 0.6em);
}

.ticker__flake {
  flex: none;
  width: 0.7em;
  height: 0.7em;
  margin: 0.3em 0.7em 0;
  stroke: #e4efff;
  stroke-width: 0.92;
  stroke-linecap: round;
  filter: drop-shadow(0 0 0.15em rgb(170 205 255 / 0.8));
}

@media (min-width: 768px) {
  .ticker__board {
    grid-template-columns: auto auto minmax(0, 1fr);
    padding: 16px 0 14px;
  }

  .ticker__bande {
    gap: 1rem;
    padding-right: clamp(1rem, 2.4vw, 2.25rem);
  }

  .ticker__boot {
    width: clamp(3.2rem, 5vw, 4rem);
    height: clamp(3.2rem, 5vw, 4rem);
  }

  .ticker__wordmark {
    width: clamp(10.5rem, 19vw, 17.5rem);
  }

  .ticker__toggle {
    margin-right: 0.9rem;
  }

  .ticker__window {
    grid-column: auto;
    font-size: 2.5rem;
  }
}

@media (min-width: 1200px) {
  .ticker__window {
    font-size: 3.125rem;
  }
}

/* No movement: the board shows the whole report at once */
@media (prefers-reduced-motion: reduce) {
  .ticker__board {
    grid-template-columns: 1fr;
  }

  .ticker__toggle,
  .ticker__copy + .ticker__copy {
    display: none;
  }

  .ticker__window {
    height: auto;
    padding: 0.6em var(--gutter) 1.6em; /* the polaroid below overlaps the board */
    font-size: clamp(1rem, 1.6vw, 1.25rem);
    white-space: normal;
    background: #07080a;
  }

  .ticker__track {
    display: block;
    width: auto;
    animation: none;
  }

  .ticker__copy {
    flex-wrap: wrap;
    width: auto;
  }

  .ticker__message {
    flex: 0 1 auto;
    margin-right: 1.2em;
  }

  .ticker__text {
    flex: 0 1 auto;
    width: auto;
  }

  .ticker__flake {
    display: none;
  }
}
</style>
