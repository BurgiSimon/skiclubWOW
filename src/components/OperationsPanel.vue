<script setup>
// The club's key figures as the information panel of a ski area: enamel sheet on two posts,
// pictograms, LED windows. Berg- und Talstation are at the same height – there is no lift.
import BootIcon from '@/components/brand/BootIcon.vue'
import CountUp from '@/components/CountUp.vue'
import { club } from '@/data/club.js'
import { BOTTOM_M } from '@/terrain/constants.js'
import { lit } from '@/utils/led.js'
</script>

<template>
  <div class="panel">
    <span class="panel__shadow" aria-hidden="true" />
    <span class="panel__post panel__post--left" aria-hidden="true" />
    <span class="panel__post panel__post--right" aria-hidden="true" />

    <div class="panel__sheet">
      <i v-for="n in 4" :key="n" class="panel__screw" aria-hidden="true" />

      <div class="panel__head">
        <h3 class="panel__title display">Skigebiet Kestenholz</h3>
        <p class="panel__stations">
          <span>Talstation {{ BOTTOM_M }} m ü. M.</span>
          <span>Bergstation {{ BOTTOM_M }} m ü. M.</span>
        </p>
      </div>

      <dl class="panel__rows">
        <div class="panel__row">
          <dt class="panel__label">
            <svg class="panel__picto" viewBox="0 0 48 48" aria-hidden="true">
              <path d="M3 43 19 18l7 10 5-6 14 21z" />
              <path d="M17.4 3.5h3.2V20h-3.2zM20.6 4H36l-4.4 5 4.4 5H20.6z" />
            </svg>
            Gegründet
          </dt>
          <dd class="panel__led led led-board">
            <span aria-hidden="true">{{ lit(club.founded) }}</span>
            <span class="visually-hidden">{{ club.founded }}</span>
          </dd>
          <dd class="panel__note">Von acht Kollegen, ohne Skilift.</dd>
        </div>

        <div class="panel__row">
          <dt class="panel__label">
            <svg class="panel__picto" viewBox="0 0 48 48" aria-hidden="true">
              <circle cx="24" cy="10.5" r="6" />
              <path d="M14.5 43V25.5a7 7 0 0 1 7-7h5a7 7 0 0 1 7 7V43z" />
              <circle cx="8.6" cy="17" r="4.4" />
              <circle cx="39.4" cy="17" r="4.4" />
              <path
                d="M2.5 43V28.8a5.5 5.5 0 0 1 5.5-5.5h3.8V43zM36.2 43V23.3H40a5.5 5.5 0 0 1 5.5 5.5V43z"
              />
            </svg>
            Mitglieder
          </dt>
          <dd class="panel__led led led-board">
            <CountUp :to="club.members" :duration="1500" :delay="350" led />
          </dd>
          <dd class="panel__note">Platz Nr. {{ club.members + 1 }} isch no frei.</dd>
        </div>

        <div class="panel__row">
          <dt class="panel__label">
            <svg class="panel__picto panel__picto--stroke" viewBox="0 0 48 48" aria-hidden="true">
              <circle cx="33" cy="9" r="5" />
              <path class="is-limb" d="m27.5 17.5-11 8.5 10 6-6 7.5" />
              <path class="is-pole" d="m28 18 6.5 7.5-6 1.5M36.5 23.5 12 32.5" />
              <path class="is-ski" d="m5 33.5 32 11.5c2.3.8 4.3.3 5.7-1.5" />
            </svg>
            Skitage pro Saison
          </dt>
          <dd class="panel__led led led-board">2–3</dd>
          <dd class="panel__note">Mehr geben die Wadli nicht her.</dd>
        </div>

        <div class="panel__row panel__row--lift">
          <dt class="panel__label">
            <svg class="panel__picto panel__picto--stroke" viewBox="0 0 48 48" aria-hidden="true">
              <path class="is-pole" d="M3 7.5 45 14" />
              <path class="is-limb" d="M24 11v26M11.5 38.5h25" />
              <path class="is-halo" d="M8 43 40 5" />
              <path class="is-ban" d="M8 43 40 5" />
            </svg>
            Skilifte
          </dt>
          <dd class="panel__led led led-board">
            <CountUp :from="9" :to="0" :duration="1800" :delay="500" led />
          </dd>
          <dd class="panel__note">
            <a class="btn btn--yellow btn--sm btn--arrow" href="#heimspiel">
              Hat uns nie aufgehalten
            </a>
          </dd>
        </div>
      </dl>
    </div>

    <!-- The club sticker ends up on everything, sooner or later -->
    <span class="panel__sticker" aria-hidden="true"><BootIcon /></span>
  </div>
</template>

<style scoped>
.panel {
  --post: clamp(5rem, 7vw, 6rem);
  position: relative;
  isolation: isolate;
  padding-bottom: var(--post);
}

.panel :focus-visible {
  outline-color: #fff;
}

/* --- Posts, feet in the snow, long blue morning shadow --- */

.panel__post {
  position: absolute;
  top: -1.1rem;
  bottom: 0;
  z-index: -1;
  width: 16px;
  border-radius: 8px 8px 0 0;
  background: linear-gradient(90deg, #6f7d8c, #dfe6ed 35%, #a3afbc 60%, #5d6977);
}

.panel__post--left {
  left: 12%;
}

.panel__post--right {
  right: 12%;
}

.panel__post::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -0.7rem;
  width: 5.5rem;
  height: 1.7rem;
  margin-left: -2.75rem;
  border-radius: 50% 50% 45% 55% / 90% 80% 20% 20%;
  background: linear-gradient(var(--c-paper) 30%, var(--c-snow) 85%);
  box-shadow: inset -0.9rem 0.1rem 0.9rem -0.6rem rgb(120 160 205 / 0.55);
}

.panel__shadow {
  position: absolute;
  left: 12%;
  right: 12%;
  bottom: 0;
  z-index: -2;
  height: calc(var(--post) * 1.1); /* starts behind the sheet */
  --shade: rgb(96 140 194 / 0.4);
  background:
    linear-gradient(var(--shade) 0 0) 0 0 / 16px 100% no-repeat,
    linear-gradient(var(--shade) 0 0) 100% 0 / 16px 100% no-repeat,
    linear-gradient(var(--shade), transparent) 0 0 / 100% 62% no-repeat;
  transform: skewX(-35deg);
  transform-origin: bottom;
}

/* --- Enamel sheet --- */

.panel__sheet {
  position: relative;
  padding: clamp(1.4rem, 3vw, 2.6rem) clamp(1.1rem, 3vw, 2.6rem) clamp(1rem, 2.2vw, 2rem);
  border-radius: 10px;
  background:
    linear-gradient(115deg, rgb(255 255 255 / 0.16), transparent 32% 68%, rgb(0 0 0 / 0.12)),
    var(--c-deep);
  box-shadow:
    inset 0 0 0 1px rgb(255 255 255 / 0.25),
    inset 0 -3px 0 rgb(0 0 0 / 0.25),
    var(--shadow-2);
  color: #fff;
}

.panel__sheet::before {
  content: '';
  position: absolute;
  inset: 9px;
  border: 2px solid rgb(255 255 255 / 0.85);
  border-radius: 5px;
  pointer-events: none;
}

.panel__screw {
  position: absolute;
  z-index: 1;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background:
    linear-gradient(35deg, transparent 43%, #4d5a69 43% 57%, transparent 57%),
    radial-gradient(circle at 35% 30%, #fff, #9aa7b5 70%);
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.5);
}

.panel__screw:nth-child(1) {
  top: 4px;
  left: 4px;
}

.panel__screw:nth-child(2) {
  top: 4px;
  right: 4px;
}

.panel__screw:nth-child(3) {
  bottom: 4px;
  left: 4px;
}

.panel__screw:nth-child(4) {
  right: 4px;
  bottom: 4px;
}

.panel__head {
  display: grid;
  gap: 0.6rem;
  padding-bottom: clamp(1rem, 2vw, 1.5rem);
}

.panel__title {
  font-size: clamp(1.55rem, 3.5vw, 2.9rem);
  letter-spacing: -0.03em;
}

.panel__stations {
  display: flex;
  flex-wrap: wrap;
  gap: 0.1rem 1.75rem;
  font-size: 0.98rem;
  font-weight: 600;
  line-height: 1.35;
}

/* --- Rows --- */

.panel__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  column-gap: 1rem;
  padding-block: clamp(0.85rem, 1.5vw, 1.1rem);
  border-top: 2px solid rgb(255 255 255 / 0.3);
}

.panel__label {
  --picto: clamp(3rem, 5vw, 4rem);
  position: relative;
  align-self: end;
  padding-left: calc(var(--picto) + clamp(0.8rem, 1.5vw, 1.25rem));
  font-size: clamp(1.15rem, 2.2vw, 1.75rem);
  font-stretch: 112%;
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.015em;
}

.panel__note {
  grid-row: 2;
  align-self: start;
  padding: 0.25rem 0 0 calc(clamp(3rem, 5vw, 4rem) + clamp(0.8rem, 1.5vw, 1.25rem));
  font-size: clamp(0.98rem, 1.3vw, 1.1rem);
  line-height: 1.35;
}

.panel__note .btn {
  margin-top: 0.35rem;
}

.panel__picto {
  position: absolute;
  top: 0;
  left: 0;
  width: var(--picto);
  height: var(--picto);
  padding: 5px;
  border-radius: 4px;
  background: #fff;
  fill: var(--c-deep);
}

.panel__picto--stroke path {
  fill: none;
  stroke: var(--c-deep);
  stroke-linejoin: round;
}

.panel__picto .is-limb {
  stroke-width: 6;
  stroke-linecap: round;
}

.panel__picto .is-pole {
  stroke-width: 3;
  stroke-linecap: round;
}

.panel__picto .is-ski {
  stroke-width: 3.6;
  stroke-linecap: round;
}

.panel__picto .is-halo {
  stroke: #fff;
  stroke-width: 9;
}

.panel__picto .is-ban {
  stroke: var(--c-red);
  stroke-width: 4.5;
}

/* Four characters wide; the unlit dots use the same 0.1em raster as the font */
.panel__led {
  grid-area: 1 / 2 / span 2;
  width: calc(2.4em + 0.4em);
  padding: 0.05em 0.2em;
  background:
    radial-gradient(circle, #33270f 0 0.034em, transparent 0.046em) 0 0 / 0.1em 0.1em content-box,
    var(--c-led-bg);
  font-size: 2.1875rem;
  line-height: 1.3em;
  text-align: right;
  white-space: nowrap;
}

.panel__sticker {
  position: absolute;
  right: calc(12% - 1.7rem);
  bottom: calc(var(--post) * 0.28);
  display: grid;
  place-items: center;
  width: 3.3rem;
  height: 3.3rem;
  border-radius: 50%;
  background: var(--c-black);
  color: #fff;
  font-size: 2.1rem;
  box-shadow:
    0 0 0 2px #fff,
    0 3px 6px rgb(11 24 56 / 0.4);
  transform: rotate(-16deg);
}

/* The sign-post needs the full width on phones */
@media (max-width: 559px) {
  .panel__row--lift .panel__led {
    grid-row: 1;
  }

  .panel__row--lift .panel__note {
    grid-column: 1 / -1;
    padding: 0.5rem 0 0;
  }

  .panel__row--lift .panel__label {
    display: flex;
    align-items: center;
    min-height: var(--picto);
  }
}

@media (min-width: 560px) {
  .panel__led {
    font-size: 3.125rem;
  }
}

@media (min-width: 1200px) {
  .panel__led {
    font-size: 3.75rem;
  }
}
</style>
