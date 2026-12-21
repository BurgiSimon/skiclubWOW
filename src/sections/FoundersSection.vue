<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ChairLift from '@/components/ChairLift.vue'
import ClubChronicle from '@/components/ClubChronicle.vue'
import ResponsiveImage from '@/components/ResponsiveImage.vue'
import { useReducedMotion } from '@/composables/useReducedMotion.js'
import { club } from '@/data/club.js'
import { photo } from '@/data/photos.js'

const founders = photo('gruender-bande')

// Lower edge of the snow at the end of the section
const EDGE =
  'M-4 20C30 34 70 36 118 33S176 17 188 12C196 8 206 10 214 14 252 40 318 45 382 41S456 26 470 16C478 10 492 9 502 13 536 27 578 28 622 25S676 14 690 9C700 6 710 7 720 12 760 38 836 41 900 37S976 27 992 15C1000 9 1012 9 1022 13 1052 26 1084 27 1120 24S1160 14 1172 10C1182 7 1192 8 1202 14 1236 40 1300 44 1356 40S1420 28 1444 20V-10H-4Z'

// Coordinates in % of the photo (x) and % of the photo height (y).
// The SVG uses a 100×75 viewBox (= the photo's 4:3 ratio), so y is scaled by 0.75 there.
// box: top-left corner of the label on wider screens.
// pin: centre of the number marker on phones; the label opens towards `grow`. The pins sit
//      above the heads, so an opened label never covers a face.
// Arrows stay clear of faces: the beer arrow comes down through the gap between two heads.
const annotations = [
  {
    label: 'Club-Fleece',
    box: { x: 2, y: 36 },
    pin: { x: 7, y: 33, grow: 'right' },
    arrow: 'M 9.5 29.8 Q 13.7 38.4 21.5 41.3',
    head: 'M 20.41 40.13 L 21.5 41.3 L 19.94 41.66',
    rotate: -4,
  },
  {
    label: 'Feierabendbier',
    box: { x: 74, y: 35 },
    pin: { x: 73.5, y: 31.5, grow: 'left' },
    arrow: 'M 72.6 28.1 Q 70.6 31.5 70.4 35.5',
    head: 'M 71.38 34.24 L 70.4 35.5 L 69.55 34.15',
    rotate: 3,
  },
  {
    label: 'Eigene Bande',
    box: { x: 82, y: 60 },
    pin: { x: 86, y: 65, grow: 'left' },
    arrow: 'M 88 50 Q 87 54 80.5 56',
    head: 'M 82.06 56.36 L 80.5 56 L 81.59 54.83',
    rotate: -3,
  },
]

// Phones only show the numbers on the photo. The numbers are buttons: a tap spells the label out.
// Until the visitor picks one, the labels take turns by themselves while the photo is on screen.
// With reduced motion there is no auto-play; a short hint below the photo says to tap instead.
const COMPACT_QUERY = '(max-width: 760px)' // keep in sync with the CSS breakpoints below
const FIRST_DELAY = 1800 // let the arrows draw first
const SHOW_FOR = 2600
const PAUSE_FOR = 450
const VISIBLE = 0.5 // share of the photo that must be on screen for the auto-play

const photoRef = ref(null)
const openNote = ref(-1)
const compact = ref(false) // known after mounting, the server has no screen
const inView = ref(false)
const autoplay = ref(true)
const reducedMotion = useReducedMotion()
const cycling = computed(
  () => compact.value && inView.value && autoplay.value && !reducedMotion.value,
)

let timer = 0
let nextNote = 0
let compactQuery = null
let viewObserver = null

function stopCycle() {
  clearTimeout(timer)
  timer = 0
}

function step() {
  if (openNote.value === -1) {
    openNote.value = nextNote
    nextNote = (nextNote + 1) % annotations.length
    timer = setTimeout(step, SHOW_FOR)
  } else {
    openNote.value = -1
    timer = setTimeout(step, PAUSE_FOR)
  }
}

watch(cycling, (on) => {
  stopCycle()
  if (on) timer = setTimeout(step, FIRST_DELAY)
  else if (autoplay.value) openNote.value = -1
})

function pickNote(index) {
  if (!compact.value) return
  // during the auto-play a tap keeps the tapped label open (even the one showing right now);
  // after that a tap toggles
  const toggle = !autoplay.value
  autoplay.value = false
  openNote.value = toggle && openNote.value === index ? -1 : index
}

// A keyboard user who reaches a number takes over, so the labels stop changing under the focus.
// Taps don't match :focus-visible and go through pickNote instead.
function onNumberFocus(event) {
  if (event.target.matches(':focus-visible')) autoplay.value = false
}

function onCompactChange(event) {
  compact.value = event.matches
}

onMounted(() => {
  compactQuery = window.matchMedia(COMPACT_QUERY)
  compact.value = compactQuery.matches
  compactQuery.addEventListener('change', onCompactChange)
  viewObserver = new IntersectionObserver(
    (entries) => {
      // several entries can arrive at once (scrolled away and back): the last one is current
      const entry = entries[entries.length - 1]
      inView.value = entry.isIntersecting && entry.intersectionRatio >= VISIBLE - 0.01
    },
    { threshold: VISIBLE },
  )
  viewObserver.observe(photoRef.value)
})

onBeforeUnmount(() => {
  stopCycle()
  compactQuery?.removeEventListener('change', onCompactChange)
  viewObserver?.disconnect()
})
</script>

<template>
  <section id="gruender" class="section founders" aria-labelledby="founders-title">
    <div class="container founders__head">
      <h2 id="founders-title" v-reveal:title class="founders__title">
        <span><span>Acht </span><span>Kollegen.</span></span> <span>Eine Idee.</span>
      </h2>
    </div>

    <figure class="founders__figure">
      <div class="founders__frame">
        <div ref="photoRef" v-reveal class="annotated">
          <ResponsiveImage
            class="annotated__photo"
            :image="founders"
            alt="Die acht Gründungsmitglieder stehen lachend hinter der schwarzen Skiclub-Kestenholz-Bande am Fussballplatz"
            sizes="(max-width: 760px) 110vw, 100vw"
          />
          <svg class="annotated__arrows" viewBox="0 0 100 75" aria-hidden="true">
            <g v-for="(note, index) in annotations" :key="note.label" :style="{ '--i': index }">
              <path class="annotated__line annotated__line--under" :d="note.arrow" />
              <path class="annotated__head annotated__head--under" :d="note.head" />
              <path class="annotated__line" :d="note.arrow" />
              <path class="annotated__head" :d="note.head" />
            </g>
          </svg>
          <ul class="annotated__labels" role="list" @focusin="onNumberFocus">
            <li
              v-for="(note, index) in annotations"
              :key="note.label"
              class="annotated__label"
              :class="[`grows-${note.pin.grow}`, { 'is-open': openNote === index }]"
              :style="{
                '--x': `${note.box.x}%`,
                '--y': `${note.box.y}%`,
                '--pin-x': `${note.pin.x}%`,
                '--pin-y': `${note.pin.y}%`,
                '--rot': `${note.rotate}deg`,
                '--i': index,
              }"
            >
              <component
                :is="compact ? 'button' : 'span'"
                class="annotated__tape hand"
                :type="compact ? 'button' : undefined"
                :aria-pressed="compact ? openNote === index : undefined"
                @click="pickNote(index)"
              >
                <span class="annotated__num">{{ index + 1 }}</span>
                <span class="annotated__text"
                  >{{ note.label }} <span class="annotated__tick" aria-hidden="true">✓</span></span
                >
              </component>
            </li>
          </ul>
        </div>
      </div>
      <figcaption class="container founders__caption">
        <span>Die Gründungsmitglieder an unserer Bande beim Sportplatz.</span>
        <span class="founders__hint hand">Tipp uf d’Nummere im Bild.</span>
      </figcaption>
    </figure>

    <div class="container">
      <p v-reveal class="founders__story">
        {{ club.founded }} haben acht Kollegen beschlossen: Kestenholz braucht einen Skiclub. Keinen
        mit Rennkader und Vereinsmeierei, sondern einen, der Skitage, Feste und Kollegen
        zusammenbringt. Heute sind wir {{ club.members }} – mit eigener Bande am Sportplatz und
        einer Agenda, die sich sehen lassen kann.
      </p>
    </div>

    <ChairLift>
      <ClubChronicle />
    </ChairLift>

    <!-- The snow hangs over the edge like on the roof of the valley station -->
    <svg
      class="founders__edge"
      viewBox="0 0 1440 48"
      preserveAspectRatio="xMidYMin slice"
      aria-hidden="true"
    >
      <path class="founders__edge-shade" :d="EDGE" />
      <path :d="EDGE" transform="translate(-2 -8)" />
    </svg>
  </section>
</template>

<style scoped>
.founders {
  --crop: max(0px, calc((100vw - 1500px) * 0.3)); /* very wide screens: less sky */
  --fade: max(1%, calc(var(--crop) + 1px));
  padding-top: clamp(4.5rem, 7vw, 7rem);
  padding-bottom: 0;
  overflow-x: clip;
}

/* The headline stands in the sky of the photo, which fades out into the snow-white page */
.founders__head {
  position: relative;
  z-index: 2;
}

.founders__title {
  font-size: clamp(2.7rem, 13.2vw, 5rem);
  font-stretch: 125%;
  font-weight: 900;
  line-height: 0.92;
  letter-spacing: -0.045em;
}

.founders__title span {
  display: block;
  white-space: nowrap;
}

.founders__figure {
  margin-top: calc(var(--overlap) * -1);
}

.founders__frame {
  overflow: hidden;
}

.annotated {
  position: relative;
  aspect-ratio: 4 / 3;
  margin-top: calc(var(--crop) * -1);
  margin-bottom: calc(var(--crop) * -0.45);
}

.annotated__photo {
  --rimg-bg: transparent;
  -webkit-mask-image: linear-gradient(transparent var(--fade), rgb(0 0 0 / 0.15) 20%, #000 37%);
  mask-image: linear-gradient(transparent var(--fade), rgb(0 0 0 / 0.15) 20%, #000 37%);
}

/* --- Felt-pen arrows ------------------------------------------------------- */

.annotated__arrows {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.annotated__arrows path {
  fill: none;
  stroke: #fff;
  stroke-width: 0.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.annotated__arrows .annotated__line--under,
.annotated__arrows .annotated__head--under {
  stroke: rgb(11 16 32 / 0.55);
  stroke-width: 1;
}

.annotated__line {
  stroke-dasharray: 30;
}

.is-revealed .annotated__line {
  animation: draw 0.8s var(--ease-out) calc(0.7s + var(--i) * 0.25s) backwards;
}

.is-revealed .annotated__head {
  animation: appear 0.2s ease calc(1.4s + var(--i) * 0.25s) backwards;
}

@keyframes draw {
  from {
    stroke-dashoffset: 30;
  }
}

@keyframes appear {
  from {
    opacity: 0;
  }
}

/* --- Labels: felt pen on masking tape -------------------------------------- */

.annotated__labels {
  margin: 0;
}

.annotated__label {
  position: absolute;
  top: var(--y);
  left: var(--x);
  display: flex;
  transform: rotate(var(--rot));
  transform-origin: center;
}

.is-revealed .annotated__label {
  animation: stick 0.45s var(--ease-spring) calc(0.5s + var(--i) * 0.25s) backwards;
}

@keyframes stick {
  from {
    opacity: 0;
    transform: rotate(calc(var(--rot) * -2)) scale(1.5);
  }
}

.annotated__tape {
  position: relative;
  isolation: isolate;
  display: inline-flex;
  align-items: center;
  padding: 0.12em 0.7em 0.2em;
  border: 0;
  background: none;
  color: var(--c-ink);
  font-size: max(1.35rem, 2.15vw);
  white-space: nowrap;
}

/* the tape itself, torn off at both ends */
.annotated__tape::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: #fffdf3;
  clip-path: polygon(
    0 8%,
    5px 0,
    calc(100% - 4px) 0,
    100% 12%,
    calc(100% - 5px) 27%,
    100% 43%,
    calc(100% - 4px) 60%,
    100% 78%,
    calc(100% - 5px) 100%,
    3px 100%,
    0 84%,
    5px 68%,
    0 52%,
    4px 34%
  );
}

.annotated__tick {
  color: var(--c-red);
}

.annotated__num {
  display: none;
}

/* label 3 hugs the right edge: anchor it there so it is never clipped */
@media (min-width: 761px) {
  .annotated__label:last-child {
    right: 6%; /* clear of the altimeter rail */
    left: auto;
  }
}

.founders__caption {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.35rem 1.5rem;
  padding-top: 0.9rem;
  font-size: 0.95rem;
  color: var(--c-muted);
}

.founders__hint {
  display: none;
  font-size: 1.3rem;
  color: var(--c-ink);
}

.founders__story {
  max-width: 50rem;
  margin: clamp(2.5rem, 5vw, 4.5rem) 0 clamp(3.5rem, 6vw, 5rem) auto;
  font-size: clamp(1.2rem, 1.9vw, 1.6rem);
  font-weight: 550;
  line-height: 1.42;
}

/* Overlaps the evening sky of the next section */
.founders__edge {
  position: absolute;
  top: calc(100% - 1px);
  left: 0;
  z-index: 1;
  width: 100%;
  height: max(48px, 100vw * 48 / 1440);
  fill: #fff;
  pointer-events: none;
}

.founders__edge-shade {
  fill: #c7daed;
  stroke: var(--c-ink);
  stroke-width: 3;
}

/* wide enough for the caption to stand next to the story */
@media (min-width: 1000px) {
  .founders__figure {
    position: relative;
  }

  .founders__caption {
    position: absolute;
    inset: 100% 0 auto;
  }

  .founders__caption > span:first-child {
    max-width: 24%;
  }

  .founders__story {
    width: 66%;
    margin-top: clamp(1.75rem, 3vw, 2.75rem);
  }
}

/* Two lines from here on; the title sits completely in the sky */
@media (min-width: 761px) {
  .founders {
    --overlap: calc(19.5vw - var(--crop));
  }

  .founders__title {
    font-size: clamp(4rem, 9.6vw, 8.75rem);
  }

  .founders__title span span {
    display: inline;
  }
}

/* no auto-play with reduced motion, so tell phone visitors that the numbers open the labels */
@media (max-width: 760px) and (prefers-reduced-motion: reduce) {
  .founders__hint {
    display: inline;
  }
}

/* Phones: numbers only, a tap (or the auto-play in the script) opens one label at a time.
   Breakpoint must match COMPACT_QUERY in the script. */
@media (max-width: 760px) {
  .founders {
    --overlap: 13vw;
  }

  /* a little closer: the outer edges hold nothing but meadow */
  .annotated {
    width: 110%;
    margin-left: -2.2%;
  }

  /* rotate (and stick on) around the number, so it stays put while the label opens */
  .annotated__label {
    --marker: 1.9rem;
    top: calc(var(--pin-y) - var(--marker) / 2);
    left: calc(var(--pin-x) - var(--marker) / 2);
    transform-origin: calc(var(--marker) / 2) 50%;
  }

  /* labels on the right open towards the left */
  .annotated__label.grows-left {
    right: calc(100% - var(--pin-x) - var(--marker) / 2);
    left: auto;
    transform-origin: calc(100% - var(--marker) / 2) 50%;
  }

  .annotated__tape {
    padding: 0;
    font-size: 1.35rem;
    -webkit-tap-highlight-color: transparent;
  }

  .grows-left .annotated__tape {
    flex-direction: row-reverse;
  }

  .annotated__num {
    display: grid;
    place-items: center;
    width: var(--marker);
    height: var(--marker);
    padding-bottom: 0.1em;
    color: var(--c-red);
  }

  .annotated__tape:focus-visible {
    outline-color: var(--c-ink);
    outline-offset: 2px;
    box-shadow: 0 0 0 2px #fff;
  }

  /* a bigger, invisible tap target around the small number */
  .annotated__tape::before {
    content: '';
    position: absolute;
    inset: -0.5rem;
  }

  .annotated__text {
    max-width: 0;
    overflow: hidden;
    opacity: 0;
    transition:
      max-width 0.45s var(--ease-out),
      opacity 0.25s ease,
      padding 0.4s var(--ease-out);
  }

  .annotated__label.is-open {
    z-index: 1;
  }

  .is-open .annotated__text {
    max-width: 8.5em;
    padding-right: 0.7rem;
    opacity: 1;
  }

  .grows-left.is-open .annotated__text {
    padding-right: 0.1rem;
    padding-left: 0.7rem;
  }
}

/* print: A4/Letter pages are narrower than 760px, so print gets the phone layout: spell all
   labels out */
@media print and (max-width: 760px) {
  .annotated__text {
    max-width: none;
    padding-inline: 0.5rem;
    opacity: 1;
  }

  .founders__hint {
    display: none;
  }
}
</style>
