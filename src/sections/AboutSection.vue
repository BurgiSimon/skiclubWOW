<script setup>
import { computed, ref } from 'vue'
import DisciplineRun from '@/components/DisciplineRun.vue'
import OperationsPanel from '@/components/OperationsPanel.vue'
import PolaroidPhoto from '@/components/PolaroidPhoto.vue'
import { club, pointingCaptions } from '@/data/club.js'
import { photo } from '@/data/photos.js'

// Every line is as wide as the first one: `width` is the font-stretch at which it measures 8.8em.
// The colours rate the difficulty like pistes do – the Jass is the black run.
const statement = [
  { text: 'Keine Rennen,', width: 123.7, piste: 'blue' },
  { text: 'keine Ranglisten,', width: 101.5, piste: 'blue' },
  { text: 'kein Trainingsplan.', width: 92.2, piste: 'blue' },
  { text: 'Dafür Skitage, Feste,', width: 83.5, piste: 'red' },
  { text: 'eine eigene Bar –', width: 104.7, piste: 'red' },
  { text: 'und ein Jass, den wir', width: 83.5, piste: 'black' },
  { text: 'ernster nehmen als', width: 90.7, piste: 'black' },
  { text: 'jede Piste.', width: 125, piste: 'black' },
]

const pointing = photo('skitag-doert')
const captionIndex = ref(0)
const caption = computed(() => pointingCaptions[captionIndex.value])
function nextCaption() {
  captionIndex.value = (captionIndex.value + 1) % pointingCaptions.length
}
</script>

<template>
  <section id="ueber-uns" class="section about" aria-labelledby="about-title">
    <div class="container">
      <div class="about__head">
        <h2 id="about-title" v-reveal:title class="section-title about__title">
          <span class="about__line">Kei normale</span>
          <span class="about__line">Skiclub.</span>
        </h2>

        <!-- They point at the mountain in the hero, so the photo sits right below it -->
        <div class="about__pointing">
          <div class="about__polaroid" @click="nextCaption">
            <PolaroidPhoto
              :image="pointing"
              alt="Sechs Skiclub-Mitglieder am Pistenrand schauen in dieselbe Richtung – die beiden links zeigen dramatisch dorthin"
              :rotate="4"
              ratio="4 / 5"
              position="50% 45%"
              sizes="(min-width: 1024px) 420px, (min-width: 600px) 40vw, 68vw"
            >
              <template #caption>
                <button type="button" class="about__caption" @click.stop="nextCaption">
                  <Transition name="caption" mode="out-in">
                    <span :key="caption">«{{ caption }}»</span>
                  </Transition>
                  <span class="visually-hidden"> – andere Bildlegende anzeigen</span>
                </button>
              </template>
            </PolaroidPhoto>
          </div>
          <p class="about__hint hand" aria-hidden="true">
            Klick für e neui<br />Bildlegände
            <svg viewBox="0 0 60 40">
              <path d="M4 8c14 22 30 26 50 22M54 30l-12-7M54 30l-10 9" />
            </svg>
          </p>
        </div>
      </div>

      <div class="about__fit">
        <p class="about__statement display">
          <template v-for="(line, i) in statement" :key="line.text"
            ><span
              v-reveal:title="(i % 3) * 60"
              class="about__statement-line"
              :class="`is-${line.piste}`"
              :style="{ fontStretch: `${line.width}%` }"
              >{{ line.text }}</span
            >{{ ' ' }}</template
          >
        </p>
      </div>

      <div class="about__facts">
        <p v-reveal class="about__body">
          Gegründet {{ club.founded }} von acht Kollegen aus Kestenholz, heute
          {{ club.members }} Mitglieder&nbsp;– alle volljährig, alle mit Freude am Schnee und an
          guter Gesellschaft. Was uns verbindet: gemeinsame Tage in den Bergen und alles, was danach
          kommt.
        </p>
        <OperationsPanel v-reveal class="about__panel" />
      </div>

      <p v-reveal class="about__lead-in">Unsere vier Disziplinen, nach Schwierigkeit sortiert:</p>
    </div>

    <DisciplineRun />
  </section>
</template>

<style scoped>
.about {
  padding-bottom: 0;
  /* the panel's shadow and the tilted photo may leave the page sideways, not upwards */
  overflow-x: clip;
}

/* --- Title and polaroid --- */

.about__line {
  display: block;
  white-space: nowrap;
}

.about__head {
  display: flex;
  flex-direction: column-reverse;
}

.about__pointing {
  position: relative;
  z-index: 1;
  width: min(70vw, 340px);
  margin: calc(var(--section-pad) * -1 - 0.9rem) -0.25rem 5.5rem auto;
}

.about__polaroid {
  cursor: pointer;
}

.about__polaroid:hover :deep(.polaroid) {
  transform: rotate(1.5deg) scale(1.02);
}

.about__caption {
  min-height: 44px;
  padding: 0.1rem 0.6rem;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
}

.caption-enter-active,
.caption-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.25s ease;
}

.caption-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.caption-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

.about__hint {
  position: absolute;
  top: calc(100% + 1.1rem);
  right: 5rem;
  width: max-content;
  font-size: 1.3rem;
  color: var(--c-muted);
  transform: rotate(-4deg);
}

.about__hint svg {
  position: absolute;
  top: -0.6rem;
  left: calc(100% + 0.5rem);
  width: 42px;
  height: 28px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
  transform: rotate(-75deg);
}

/* --- Statement: a block as wide as the page, set with the width axis --- */

.about__fit {
  container-type: inline-size;
  /* the block is 0.84 times as high as wide: never taller than the window */
  max-width: max(34rem, (100svh - var(--header-h) - 4rem) / 0.84);
  margin-top: clamp(3.5rem, 8vw, 7rem);
}

.about__statement {
  font-size: calc(100cqi / 8.86);
  line-height: 0.93;
  word-spacing: 0.05em;
}

.about__statement-line {
  display: block;
  white-space: nowrap;
}

.about__statement-line.is-blue {
  color: var(--c-blue);
}

.about__statement-line.is-red {
  color: var(--c-red);
}

.about__statement-line.is-black {
  color: var(--c-black);
}

/* --- Facts --- */

.about__facts {
  display: grid;
  gap: 3.5rem;
  margin-top: clamp(4rem, 6vw, 5rem);
}

.about__body {
  max-width: 34rem;
  font-size: clamp(1.25rem, 2.15vw, 1.95rem);
  font-weight: 500;
  line-height: 1.36;
  letter-spacing: -0.012em;
}

.about__lead-in {
  max-width: 24ch;
  text-wrap: balance;
  margin-block: clamp(4rem, 6vw, 5rem) clamp(1.5rem, 3vw, 2.5rem);
  font-size: clamp(1.4rem, 2.6vw, 2.2rem);
  font-stretch: 112%;
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.02em;
}

@media (min-width: 600px) {
  .about__head {
    flex-direction: row;
    justify-content: space-between;
  }

  .about__pointing {
    flex: none;
    width: clamp(240px, 33vw, 430px);
    margin: calc(var(--section-pad) * -1 - 1.7rem) 0 0 1rem;
  }

  .about__title {
    flex: none;
    margin-right: -4rem;
  }

  .about__hint {
    top: auto;
    right: calc(100% + 1.25rem);
    bottom: 3.5rem;
    font-size: 1.5rem;
    text-align: right;
  }

  .about__hint svg {
    top: 100%;
    left: calc(100% - 2rem);
    width: 48px;
    height: 32px;
    transform: none;
  }
}

@media (min-width: 1024px) {
  .about__facts {
    grid-template-columns: minmax(0, 4fr) minmax(0, 7fr);
    gap: clamp(3rem, 6vw, 6rem);
    align-items: center;
  }
}
</style>
