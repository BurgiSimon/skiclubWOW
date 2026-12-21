<script setup>
// The four disciplines as one run: snow on the left, photos on the right, and the edge between
// them is a carved S-curve that swings through all four rows (on phones: a snowdrift above and
// below each photo). The big word exists twice – in ink on the snow and, cut out with the photo,
// in white – so it changes colour exactly along the edge.
import { onBeforeUnmount, onMounted, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import JassCards from '@/components/JassCards.vue'
import ResponsiveImage from '@/components/ResponsiveImage.vue'
import { PISTES } from '@/data/events.js'
import { photo } from '@/data/photos.js'

const disciplines = [
  {
    id: 'skifahre',
    word: 'Skifahre',
    piste: 'blue',
    icon: 'ski',
    text: 'Zwei bis drei interne Skitage pro Saison\u00a0– und 2027 zum ersten Mal ein öffentlicher Skitag für alle.',
    image: photo('skitag-sessellift'),
    alt: 'Skifahrer bei einer Pause neben dem Sessellift, Sonne und Bergpanorama',
    position: '78% 60%',
  },
  {
    id: 'feschte',
    word: 'Feschte',
    piste: 'red',
    icon: 'party',
    text: 'Season End Party, Paradislifest und rund zweimal im Jahr unsere eigene Skiclub-Bar in Kestenholz.',
    image: photo('paradisli-fest'),
    alt: 'Volle Festbänke am Paradislifest vor der Holzhütte mit alten Ski an der Wand',
    position: '50% 82%',
  },
  {
    id: 'jasse',
    word: 'Jasse',
    piste: 'black',
    icon: 'jass',
    text: 'Der Skiclub-Jass im Oktober: der einzige Wettkampf, den wir wirklich ernst nehmen.',
  },
  {
    id: 'zaeme-sii',
    word: 'Zäme sii',
    piste: 'yellow',
    icon: 'trip',
    text: 'Vereinsreise, GV und spontane Höcks. Am Ende sind wir vor allem eins: ein Haufen guter Kollegen.',
    image: photo('herbst-feuer'),
    alt: 'Herbstabend mit Feuerstelle, Festbänken und Mitgliedern im Wald',
    position: '50% 74%',
  },
]

/* --- The edge -------------------------------------------------------------
   All numbers are percent of a row. `carve` widens the photo in the middle of its row only, so
   the curve stays continuous from one row to the next. */

const STEPS = 22
const REST = 4
const OPEN = -6
const steps = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS)
const pct = (n) => `${n.toFixed(2)}%`

const edgeX = (row, t, carve) =>
  48 + 7.5 * Math.cos(Math.PI * (row + t)) + carve * Math.sin(Math.PI * t) ** 2

function wideClip(row, carve) {
  const edge = steps.map((t) => `${pct(edgeX(row, t, carve))} ${pct(t * 100)}`)
  return `polygon(${edge.join(', ')}, 100% 100%, 100% 0%)`
}

function tallClip(row, carve) {
  const flip = row % 2 ? -1 : 1
  const top = steps.map((t) => {
    const y = 9.5 + 6.5 * flip * Math.cos(Math.PI * t) + carve * 0.4
    return `${pct(t * 100)} ${pct(y)}`
  })
  const bottom = steps.map((t) => {
    const y = 97.4 + 2.4 * flip * Math.sin(Math.PI * t * 1.6)
    return `${pct(100 - t * 100)} ${pct(y)}`
  })
  return `polygon(${[...top, ...bottom].join(', ')})`
}

const runs = disciplines.map((item, row) => ({
  ...item,
  clip: {
    '--wide': wideClip(row, REST),
    '--wide-open': wideClip(row, OPEN),
    '--tall': tallClip(row, REST),
    '--tall-open': tallClip(row, OPEN),
  },
}))

// The ski track the photos open up to
const track = (offset) =>
  disciplines
    .flatMap((_, row) =>
      steps.map((t) => `${(edgeX(row, t, OPEN) - offset).toFixed(2)} ${(row + t).toFixed(3)}`),
    )
    .reduce((d, point, i) => `${d}${i ? 'L' : 'M'}${point}`, '')
const TRACKS = [track(1.5), track(2.5)]

/* --- The row in the middle of the screen is open --------------------------- */

const active = ref(null)
const listRef = ref(null)
let observer = null

onMounted(() => {
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const { id } = entry.target.dataset
        if (entry.isIntersecting) active.value = id
        else if (active.value === id) active.value = null
      }
    },
    { rootMargin: '-50% 0px -49% 0px' },
  )
  for (const el of listRef.value.querySelectorAll('.run')) observer.observe(el)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div class="disciplines">
    <svg
      class="disciplines__track"
      :viewBox="`0 0 100 ${disciplines.length}`"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path v-for="d in TRACKS" :key="d" :d="d" />
    </svg>

    <ul ref="listRef" class="disciplines__list" role="list">
      <li
        v-for="item in runs"
        :key="item.id"
        class="run"
        :class="[`run--${item.piste}`, { 'is-active': active === item.id }]"
        :data-id="item.id"
        :style="item.clip"
      >
        <div class="run__stage">
          <h3 class="run__word display container">{{ item.word }}</h3>
          <div class="run__window">
            <div class="run__media" :class="{ 'run__media--photo': item.image }">
              <ResponsiveImage
                v-if="item.image"
                :image="item.image"
                :alt="item.alt"
                :position="item.position"
                sizes="(min-width: 768px) 66vw, 100vw"
              />
              <JassCards v-else :open="active === item.id" />
            </div>
            <span class="run__word run__word--over display container" aria-hidden="true">
              {{ item.word }}
            </span>
          </div>
        </div>

        <div class="run__copy container">
          <span class="run__marker" aria-hidden="true">
            <span class="run__disc"><AppIcon :name="item.icon" /></span>
          </span>
          <div class="run__text">
            <p class="run__level">
              <span class="visually-hidden">Schwierigkeitsgrad: </span
              >{{ PISTES[item.piste].level }}
            </p>
            <p>{{ item.text }}</p>
          </div>
        </div>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.disciplines {
  position: relative;
}

.disciplines__track {
  display: none;
}

.disciplines__list {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 3.5rem;
  padding-bottom: 4rem;
}

.run {
  --disc: var(--c-blue);
  --disc-fg: #fff;
  position: relative;
}

.run--red {
  --disc: var(--c-red);
}

.run--black {
  --disc: var(--c-black);
}

.run--yellow {
  --disc: var(--c-yellow);
  --disc-fg: var(--c-ink);
}

/* --- Phones: word astride the snowdrift, photo below it --- */

.run__stage {
  position: relative;
  height: 122vw;
}

.run__word {
  display: block;
  padding-top: 0.06em;
  font-size: 17.2vw;
  line-height: 1;
  letter-spacing: -0.045em;
  white-space: nowrap;
}

.run__window {
  position: absolute;
  inset: 0;
  clip-path: var(--tall);
  transition: clip-path 0.9s var(--ease-out);
}

.is-active .run__window {
  clip-path: var(--tall-open);
}

.run__media {
  position: absolute;
  inset: 0;
}

.run__media :deep(.rimg img) {
  scale: 1.07;
  transition:
    opacity 0.6s ease,
    scale 1.4s var(--ease-out);
}

.is-active .run__media :deep(.rimg img) {
  scale: 1;
}

/* Keeps the white part of the word readable */
.run__media--photo::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(rgb(11 24 56 / 0.72), rgb(11 24 56 / 0.4) 18%, transparent 42%);
  pointer-events: none;
}

.run__word--over {
  position: relative;
  color: #fff;
  user-select: none;
}

.run__copy {
  position: relative;
  display: flex;
  gap: 1.1rem;
  margin-top: 0.75rem;
}

.run__text {
  max-width: 30rem;
  font-size: 1.0625rem;
  line-height: 1.5;
}

.run__level {
  font-size: 1.35em;
  font-stretch: 118%;
  font-weight: 850;
  line-height: 1.2;
  letter-spacing: -0.02em;
  text-transform: capitalize;
}

/* Piste marker: a disc on a pole */
.run__marker {
  position: relative;
  flex: none;
  width: 3.75rem;
}

.run__marker::before {
  content: '';
  position: absolute;
  top: 3rem;
  bottom: -1.25rem;
  left: 50%;
  width: 6px;
  margin-left: -3px;
  background: linear-gradient(90deg, rgb(0 0 0 / 0.28), transparent 60%), var(--c-orange);
}

.run__disc {
  position: relative;
  display: grid;
  place-items: center;
  width: 3.75rem;
  height: 3.75rem;
  border: 4px solid #fff;
  border-radius: 50%;
  background: var(--disc);
  color: var(--disc-fg);
  font-size: 1.5rem;
  box-shadow: 0 0 0 1.5px var(--disc);
}

.run--yellow .run__disc {
  box-shadow: 0 0 0 1.5px var(--c-ink);
}

/* --- From tablets up: the S-curve --- */

@media (min-width: 768px) {
  .disciplines__track {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    fill: none;
    stroke: var(--c-glacier);
    stroke-width: 5;
  }

  .disciplines__track path {
    vector-effect: non-scaling-stroke;
  }

  .disciplines__list {
    gap: 0;
    padding-bottom: 0;
  }

  .run {
    display: grid;
    min-height: clamp(24rem, 41vw, 46rem);
  }

  .run__stage,
  .run__copy {
    grid-area: 1 / 1;
  }

  .run__stage {
    height: auto;
  }

  .run__word {
    padding-top: clamp(1.5rem, 4.2vw, 4.5rem);
    font-size: clamp(5rem, 12.2vw, 13rem);
    line-height: 0.94;
  }

  .run__window {
    clip-path: var(--wide);
  }

  .is-active .run__window,
  .run:hover .run__window {
    clip-path: var(--wide-open);
  }

  .run:hover .run__media :deep(.rimg img) {
    scale: 1;
  }

  .run__media {
    inset: 0 0 0 34%;
  }

  .run__media--photo::after {
    background: linear-gradient(rgb(11 24 56 / 0.62), rgb(11 24 56 / 0.35) 34%, transparent 62%);
  }

  .run__copy {
    align-self: end;
    margin-top: 0;
    padding-bottom: clamp(1.5rem, 4vw, 3.5rem);
    pointer-events: none;
  }

  .run__text {
    /* what is left of the 37% that are always snow */
    max-width: calc(37vw - max(var(--gutter), (100vw - var(--container)) / 2) - 5.25rem);
    font-size: clamp(0.95rem, 1.45vw, 1.35rem);
    pointer-events: auto;
  }

  .run__marker::before {
    bottom: calc(clamp(1.5rem, 4vw, 3.5rem) * -1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .run .run__window {
    clip-path: var(--tall-open);
  }
}

@media (min-width: 768px) and (prefers-reduced-motion: reduce) {
  .run .run__window {
    clip-path: var(--wide-open);
  }
}

/* The track is laid while you ski down */
@supports (animation-timeline: view()) {
  @media (min-width: 768px) and (prefers-reduced-motion: no-preference) {
    .disciplines__track {
      animation: lay-track linear both;
      animation-timeline: view();
      animation-range: entry 35% exit 45%;
    }
  }
}

@keyframes lay-track {
  from {
    clip-path: inset(0 0 100%);
  }

  to {
    clip-path: inset(0);
  }
}
</style>
