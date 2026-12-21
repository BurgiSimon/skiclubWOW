<script setup>
// «Heimspiel»: the powder day of January 2026 told like a ski-film poster – big stills and clips
// that overlap and run off the page – followed by the «Halber Skilift» and the fire.
import AutoVideo from '@/components/AutoVideo.vue'
import ResponsiveImage from '@/components/ResponsiveImage.vue'
import HalberSkilift from '@/components/heimspiel/HalberSkilift.vue'
import { photo } from '@/data/photos.js'
import powderRun from '@/assets/media/powder-run.mp4'
import powderRunWebm from '@/assets/media/powder-run.webm'
import powderRunPoster from '@/assets/media/powder-run-poster.jpg?format=webp&quality=80'
import kicker from '@/assets/media/kicker.mp4'
import kickerWebm from '@/assets/media/kicker.webm'
import kickerPoster from '@/assets/media/kicker-poster.jpg?format=webp&quality=80'

const schanzenbau = photo('chestehouz-schanzenbau')
const feuer = photo('chestehouz-feuer')
</script>

<template>
  <section id="heimspiel" class="section section--dark heimspiel" aria-labelledby="powder-title">
    <div class="film">
      <div class="container film__copy">
        <h2 id="powder-title" v-reveal:title class="section-title film__title">
          <span>Kei Lift?</span> <span>Kei Problem.</span>
        </h2>
        <p v-reveal class="section-intro film__intro">
          Skilifte in Kestenholz: null. Als im Januar 2026 trotzdem Neuschnee lag, haben wir die Ski
          aus dem Keller geholt, eine Schanze geschaufelt und einen halben Skilift improvisiert.
        </p>
      </div>

      <figure class="film__build">
        <div v-reveal class="film__frame">
          <ResponsiveImage
            :image="schanzenbau"
            alt="Zwei Mitglieder schaufeln im Neuschnee eine Schanze"
            sizes="(min-width: 640px) 38vw, 86vw"
            position="50% 60%"
          />
        </div>
        <figcaption class="note note--build hand">
          <svg viewBox="0 0 60 50" aria-hidden="true">
            <path d="M46 46C44 30 34 16 14 8M32 4L12 7l7 19" />
          </svg>
          <span>Früsch<br />usem Chäller.</span>
        </figcaption>
      </figure>

      <figure class="film__kicker">
        <div v-reveal class="film__frame">
          <AutoVideo
            :src="kicker"
            :webm="kickerWebm"
            :poster="kickerPoster"
            name="Schanze"
            label="Mitglieder springen über die selbst geschaufelte Schanze"
            position="42% 50%"
            control-side="left"
          />
        </div>
        <figcaption class="note note--kicker hand">
          <svg viewBox="0 0 90 60" aria-hidden="true">
            <path d="M86 12C62 6 34 14 10 40M12 18l-3 23 23-2" />
          </svg>
          <span>D’Schanze.<br />Handgmacht.</span>
        </figcaption>
      </figure>

      <div class="container film__lower">
        <!-- Set like the title and credits at the foot of a film poster -->
        <div v-reveal class="credits">
          <p>
            <span class="credits__by">Der Skiclub Kestenholz zeigt</span>
            <strong class="credits__title display">
              <span>Vom Keller</span> <span>auf die Schanze</span>
            </strong>
          </p>
          <ul class="credits__cast" role="list">
            <li><b>1 Schanze</b> handgeschaufelt</li>
            <li>
              <a href="#halber-skilift"><b>½ Skilift</b> Eigenbau</a>
            </li>
            <li><b>0 Liftanlagen</b> nicht im Bild</li>
          </ul>
          <p class="credits__end">Fortsetzung, sobald es wieder schneit.</p>
        </div>

        <figure class="film__powder">
          <div v-reveal class="film__frame">
            <AutoVideo
              :src="powderRun"
              :webm="powderRunWebm"
              :poster="powderRunPoster"
              name="Pulverschnee"
              label="Ein Mitglied zieht Schwünge in den Neuschnee einer Wiese in Kestenholz"
            />
          </div>
          <figcaption class="note note--powder hand">
            <span>Pulverschnee<br />in Chestehouz.<br />Kein Witz.</span>
            <svg viewBox="0 0 90 60" aria-hidden="true">
              <path d="M4 44C30 54 56 44 80 18M60 14l21 3 2 22" />
            </svg>
          </figcaption>
        </figure>
      </div>
    </div>

    <div class="slope">
      <!-- the Jura, far away -->
      <svg class="slope__jura" viewBox="0 0 1440 200" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M0 74C70 58 120 60 190 66S330 30 420 34 560 62 640 58 790 22 890 26 1030 60 1120 52 1290 14 1440 30V200H0Z"
        />
        <path
          d="M0 128C110 104 210 112 320 118S520 84 660 92 880 128 1010 116 1260 82 1440 104V200H0Z"
        />
      </svg>
      <HalberSkilift />
      <svg class="slope__snow" viewBox="0 0 1440 160" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 76C190 20 400 14 640 56S1080 132 1440 44V161H0Z" />
      </svg>
    </div>

    <div class="fire">
      <figure class="fire__figure">
        <div v-reveal class="fire__frame">
          <ResponsiveImage
            :image="feuer"
            alt="Gruppe am Feuer im verschneiten Kestenholz"
            sizes="(min-width: 768px) 66vw, 100vw"
            position="50% 60%"
          />
        </div>
        <figcaption class="fire__caption">
          <p v-reveal class="fire__text">
            Den Rest sind wir selber hochgelaufen. Après-Ski gab’s am Feuer.
          </p>
          <p class="fire__note hand">Feuer statt Hütte.</p>
        </figcaption>
      </figure>
    </div>
  </section>
</template>

<style scoped>
.heimspiel {
  --cut: clamp(6px, 0.75vw, 12px);
  padding-block: 0;
  background: var(--c-sky);
  overflow-x: clip;
}

/* --- The poster ----------------------------------------------------------- */

.film {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

.film figure {
  position: relative;
}

.film__copy {
  padding-top: var(--section-pad);
}

.film__title span {
  display: block;
  white-space: nowrap;
}

.film__intro {
  margin-top: 1.4rem;
}

/* Frames are cut out of each other: the gap is the sky behind them */
.film__kicker .film__frame,
.film__powder .film__frame {
  box-shadow: 0 0 0 var(--cut) var(--c-sky);
}

.film__build {
  width: 86%;
  margin-top: 2.5rem;
  justify-self: end;
}

.film__build .film__frame {
  aspect-ratio: 3 / 4;
}

.film__kicker {
  z-index: 1;
  width: 100%;
  margin-top: -14vw;
}

.film__kicker .film__frame {
  aspect-ratio: 5 / 4;
}

.film__lower {
  display: grid;
  gap: 3.5rem;
  margin-top: 3rem;
}

.film__powder {
  z-index: 2;
  width: 82%;
}

.film__powder .film__frame {
  aspect-ratio: 540 / 960;
}

.note {
  z-index: 3;
  display: flex;
  align-items: flex-end;
  gap: 0.75rem;
  padding-top: 1.1rem;
  font-size: clamp(1.8rem, 2.7vw, 2.7rem);
}

.note svg {
  flex: none;
  width: 2em;
  overflow: visible;
  fill: none;
  stroke: currentColor;
  stroke-width: 5;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.note--kicker {
  justify-content: flex-end;
  padding-right: var(--gutter);
}

.note--kicker svg {
  align-self: center;
  transform: rotate(80deg);
}

.note--powder {
  white-space: nowrap;
}

/* stands below the clip and points up at it */
.note--powder svg {
  align-self: flex-start;
  transform: rotate(-65deg);
}

/* Written on the print itself, in the snow below the skis it points at */
.note--build {
  position: absolute;
  top: 60.5%;
  left: 5%;
  gap: 0;
  padding: 0;
  color: var(--c-deep);
  font-size: 1.6rem;
  line-height: 1;
  text-shadow:
    0 0 4px #fff,
    0 0 8px #fff,
    0 0 14px #fff;
}

.note--build svg {
  width: 1.7em;
  margin: 0 -1.1em 1.9em 0;
}

/* --- Title and credits ----------------------------------------------------- */

.credits {
  display: grid;
  align-content: start;
  gap: 1.5rem;
}

.credits__by,
.credits__end {
  font-size: clamp(1.05rem, 1.5vw, 1.3rem);
}

.credits__title {
  display: block;
  margin-top: 0.5rem;
  font-size: min(2.4rem, 8.6vw);
}

.credits__title span {
  display: block;
  white-space: nowrap;
}

/* The narrow cut of film credits */
.credits__cast {
  display: grid;
  gap: 0.1em;
  font-size: clamp(1.5rem, 2.3vw, 2.25rem);
  font-stretch: 62%;
  font-weight: 500;
  line-height: 1.15;
}

.credits__cast b {
  font-weight: 800;
  text-transform: uppercase;
}

.credits__cast a {
  display: inline-block;
  line-height: max(44px, 1.45em);
  text-decoration-thickness: 2px;
  text-underline-offset: 0.18em;
}

.credits__cast a:hover {
  color: var(--c-yellow);
}

@media (min-width: 640px) {
  /* The shovel photo sits in the top right corner of the poster, the jump runs in from the left
     and the powder run stands in front of both. Everything scales with the viewport width. */
  .film__copy,
  .film__build {
    grid-area: 1 / 1;
  }

  .film__copy {
    padding-bottom: 12vw;
  }

  .film__intro {
    max-width: min(38rem, 38vw);
  }

  .film__build {
    width: min(34.5vw, 700px);
    margin-top: 0;
  }

  .film__build .film__frame {
    min-height: 100%;
  }

  .film__kicker {
    width: min(74vw, 1340px);
    margin-top: -7.5vw;
  }

  .film__kicker .film__frame {
    aspect-ratio: 832 / 464;
  }

  .film__lower {
    grid-template-columns: minmax(0, 1fr) min(31vw, 480px);
    gap: 5vw;
    margin-top: 0;
  }

  .film__powder {
    width: 100%;
    margin-top: -11vw;
  }

  .credits {
    padding-top: clamp(2.5rem, 5vw, 5rem);
  }

  .credits__title {
    font-size: clamp(2rem, 4.1vw, 4.3rem);
  }

  .note {
    gap: 0.45rem;
    font-size: clamp(1.2rem, 2.5vw, 2.7rem);
  }

  /* On the sky next to the print, level with the skis */
  .note--build {
    top: 63%;
    right: calc(100% + 0.6rem);
    left: auto;
    flex-direction: row-reverse;
    color: inherit;
    font-size: clamp(1.25rem, 2.4vw, 2.6rem);
    text-shadow: none;
    white-space: nowrap;
  }

  .note--build svg {
    width: 1.5em;
    margin: 0 0 1.5em -0.9em;
    transform: scaleX(-1);
  }

  .note--kicker {
    position: absolute;
    bottom: 34%;
    left: calc(100% + var(--cut) + 1rem);
    padding: 0;
    white-space: nowrap;
  }

  .note--kicker svg {
    width: 1.6em;
    align-self: auto;
    transform: none;
  }
}

@media (min-width: 900px) {
  .film__intro {
    max-width: min(38rem, 42vw);
  }
}

@media (min-width: 1080px) {
  .note--powder {
    position: absolute;
    right: calc(100% + var(--cut) + 1rem);
    bottom: 1rem;
    padding: 0;
  }

  .note--powder svg {
    align-self: auto;
    transform: none;
  }
}

/* --- Lift: the sky gets lighter towards the horizon ------------------------- */

.slope {
  --hill: clamp(56px, 11vw, 180px);
  position: relative;
  padding-block: clamp(6rem, 13vw, 11rem) calc(var(--hill) + clamp(1rem, 2.5vw, 2.5rem));
  background: linear-gradient(var(--c-sky) 50%, #6aaaf0 calc(100% - var(--hill)));
}

@media (min-width: 900px) {
  .slope {
    padding-top: 4rem;
  }
}

.slope__jura,
.slope__snow {
  position: absolute;
  left: 0;
  width: 100%;
}

.slope__jura {
  bottom: 0;
  height: calc(var(--hill) * 2.1);
  fill: #fff;
  fill-opacity: 0.32;
}

.slope__snow {
  bottom: -1px;
  z-index: 2;
  height: var(--hill);
  fill: var(--c-snow);
  pointer-events: none;
}

/* --- Fire: down on the snow ------------------------------------------------ */

.fire {
  position: relative;
  z-index: 3;
  /* the next section goes on in the same snow and brings its own padding */
  padding-bottom: clamp(1.5rem, 3vw, 3rem);
  background: var(--c-snow);
  color: var(--c-ink);
}

.fire__frame {
  aspect-ratio: 1284 / 844;
}

.fire__caption {
  display: grid;
  gap: 1rem;
  padding: 1.75rem var(--gutter) 0;
}

.fire__text {
  max-width: 24rem;
  font-size: clamp(1.5rem, 2.5vw, 2.3rem);
  font-stretch: 112%;
  font-weight: 800;
  line-height: 1.12;
  letter-spacing: -0.02em;
}

.fire__note {
  color: var(--c-blue);
  font-size: clamp(1.6rem, 3vw, 3rem);
  white-space: nowrap;
  transform: rotate(-3deg);
  transform-origin: 0 50%;
}

@media (min-width: 768px) {
  .fire__figure {
    display: grid;
    grid-template-columns: min(68vw, 1284px) minmax(0, 1fr);
    align-items: end;
  }

  /* stands on the slope, not under it */
  .fire__frame {
    margin-top: calc(var(--section-pad) * -0.3);
  }

  .fire__caption {
    padding: 0 var(--gutter) 0.5rem clamp(1.5rem, 3vw, 3.5rem);
  }
}
</style>
