<script setup>
// «Diaabend»: the lights are off, a projector throws a blank slide at the wall, the club has taken
// its seats. Below it the photos themselves, big and glowing. The slide show lives in LightboxDialog.
import { computed, nextTick, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import DiaAudience from '@/components/DiaAudience.vue'
import ResponsiveImage from '@/components/ResponsiveImage.vue'
import { useReducedMotion } from '@/composables/useReducedMotion.js'
import { useLightbox } from '@/composables/useUi.js'
import { club, instagramUrl } from '@/data/club.js'
import { gallery, GALLERY_FILTERS } from '@/data/photos.js'
import { composeMosaic, MEDIUM, NARROW, WIDE } from '@/utils/mosaic.js'

const { open } = useLightbox()
const reducedMotion = useReducedMotion()

const screenRef = ref(null)
const audienceRef = ref(null)
const gridRef = ref(null)
const filter = ref('alle')
const switching = ref(false)

const trays = GALLERY_FILTERS.map((item) => ({ ...item, photos: photosOf(item.id) }))
const items = computed(() => photosOf(filter.value))
const countLabel = computed(() => `${items.value.length} Dias`)

function photosOf(id) {
  return id === 'alle' ? gallery : gallery.filter((item) => item.category === id)
}

// Three compositions of the same photos (CSS picks one by screen size): positions in percent of
// the grid's width and height, so the whole wall scales without any script.
const layouts = computed(() => ({
  s: composeMosaic(items.value, NARROW),
  m: composeMosaic(items.value, MEDIUM),
  l: composeMosaic(items.value, WIDE),
}))

const gridStyle = computed(() => ({
  '--m-height': layouts.value.m.height.toFixed(3),
  '--l-height': layouts.value.l.height.toFixed(3),
}))

const tiles = computed(() => {
  const { s, m, l } = layouts.value
  const place = (key, { height, tiles }, i) => ({
    [`--${key}-x`]: `${tiles[i].x.toFixed(3)}%`,
    [`--${key}-y`]: `${((tiles[i].y / height) * 100).toFixed(3)}%`,
    [`--${key}-w`]: `${tiles[i].w.toFixed(3)}%`,
    [`--${key}-h`]: `${((tiles[i].h / height) * 100).toFixed(3)}%`,
  })
  return new Map(
    items.value.map((item, i) => {
      const paired = s.tiles[i].columns > 1
      return [
        item.file,
        {
          index: i,
          paired,
          style: { ...place('m', m, i), ...place('l', l, i) },
          sizes: [
            `(min-width: 1024px) ${Math.ceil(l.tiles[i].w)}vw`,
            `(min-width: 700px) and (max-height: 500px) ${Math.ceil(l.tiles[i].w)}vw`,
            `(min-width: 700px) ${Math.ceil(m.tiles[i].w)}vw`,
            paired ? '50vw' : '100vw',
          ].join(', '),
        },
      ]
    }),
  )
})

function frameStyle({ file, picture }) {
  return {
    '--ratio': `${picture.img.w} / ${picture.img.h}`,
    viewTransitionName: switching.value ? `dia-${file}` : undefined,
  }
}

async function select(id) {
  if (filter.value === id || switching.value) return
  // photos that haven't been scrolled into view yet may now land on screen
  gridRef.value.querySelectorAll('[data-reveal]').forEach((el) => el.removeAttribute('data-reveal'))

  const apply = async () => {
    filter.value = id
    await nextTick()
  }
  if (reducedMotion.value || !document.startViewTransition) {
    await apply()
    if (!reducedMotion.value) gridRef.value.animate({ opacity: [0, 1] }, 350)
    return
  }
  const { classList } = document.documentElement
  switching.value = true
  classList.add('is-changing-tray')
  await nextTick()
  try {
    const transition = document.startViewTransition(apply)
    transition.ready.catch(() => {}) // skipped, e.g. because the window was resized: nothing lost
    await transition.finished
  } finally {
    switching.value = false
    classList.remove('is-changing-tray')
  }
}

/** Where the lightbox finds things on the page: a photo, the 'screen' or the 'audience' */
function origin(what) {
  if (what === 'screen') return screenRef.value
  if (what === 'audience') return audienceRef.value?.$el
  return gridRef.value?.querySelector(`[data-photo="${what.file}"]`)
}
</script>

<template>
  <section id="galerie" class="section section--dark gallery" aria-labelledby="gallery-title">
    <div v-reveal class="projection">
      <div class="projection__screen">
        <div ref="screenRef" class="projection__light" aria-hidden="true"></div>
        <div class="projection__text">
          <h2 id="gallery-title" v-reveal:title="250" class="section-title">
            <span>So isch’s</span> <span>gsi.</span>
          </h2>
          <div class="projection__row">
            <p class="section-intro">
              Licht aus, Leinwand runter. {{ countLabel }}, keine&nbsp;Ausreden.
            </p>
            <button
              type="button"
              class="btn btn--red"
              @click="open(items, 0, { show: true, origin })"
            >
              <AppIcon name="play" />
              Diaabend starten
            </button>
          </div>
        </div>
      </div>
      <DiaAudience ref="audienceRef" class="projection__audience" />
    </div>

    <div class="trays" role="group" aria-label="Fotos filtern">
      <button
        v-for="tray in trays"
        :key="tray.id"
        type="button"
        class="tray"
        :class="{ 'is-active': filter === tray.id }"
        :aria-pressed="filter === tray.id ? 'true' : 'false'"
        @click="select(tray.id)"
      >
        <span class="tray__slides" aria-hidden="true">
          <span v-for="(p, i) in tray.photos" :key="p.file" :style="{ '--i': i }"></span>
        </span>
        <span class="tray__label">
          <span class="hand">{{ tray.label }}</span>
          <span class="tray__count">{{ tray.photos.length }}</span>
        </span>
      </button>
    </div>
    <p class="visually-hidden" aria-live="polite">{{ countLabel }}</p>

    <ul ref="gridRef" class="mosaic" role="list" :style="gridStyle">
      <li
        v-for="item in gallery"
        v-show="tiles.has(item.file)"
        :key="item.file"
        v-reveal
        class="tile"
        :style="tiles.get(item.file)?.style"
        :data-paired="tiles.get(item.file)?.paired"
      >
        <button
          type="button"
          class="tile__btn"
          @click="open(items, tiles.get(item.file).index, { origin })"
        >
          <span
            class="tile__spill"
            aria-hidden="true"
            :style="{ backgroundImage: `url(${item.placeholder})` }"
          ></span>
          <span class="tile__photo" :data-photo="item.file" :style="frameStyle(item)">
            <ResponsiveImage
              :image="item"
              :alt="item.alt"
              :position="item.focus"
              :sizes="tiles.get(item.file)?.sizes"
            />
          </span>
          <span class="tile__caption hand">{{ item.caption }}</span>
          <span class="visually-hidden">– Foto vergrössern</span>
        </button>
      </li>
    </ul>

    <div v-if="instagramUrl" v-reveal class="more">
      <div class="more__slides" aria-hidden="true">
        <span v-for="i in [0, 6, 12]" :key="i" class="mount">
          <span
            :style="{ backgroundImage: `url(${gallery[i % gallery.length].placeholder})` }"
          ></span>
        </span>
      </div>
      <div class="more__text">
        <p class="more__title hand">Das war längst nicht alles.</p>
        <p class="muted">Die neusten Fotos, Flyer und Geschichten gibt’s auf Instagram.</p>
      </div>
      <a class="btn btn--light btn--arrow" :href="instagramUrl" target="_blank" rel="noopener">
        <AppIcon name="instagram" />
        @{{ club.contact.instagram }}
        <span class="visually-hidden">(öffnet in neuem Tab)</span>
      </a>
    </div>
  </section>
</template>

<style scoped>
.gallery {
  --lamp: #fff4de;
  --edge: clamp(0rem, (100vw - 43.75rem) * 1, 1.25rem);
  overflow: clip;
  color: #fff;
}

/* --- The screen ------------------------------------------------------------ */

.projection {
  position: relative;
  width: min(100% - 2 * var(--gutter), var(--container));
  margin-inline: auto;
}

.projection__screen {
  position: relative;
  padding: clamp(1.75rem, 5vw, 4.5rem) clamp(1.35rem, 5.5vw, 5rem) var(--audience);
  color: var(--c-night);
  --audience: clamp(8.5rem, 18.5vw, 15.6rem);
}

/* light on the wall around the screen */
.projection__screen::before {
  content: '';
  position: absolute;
  inset: -22% -14%;
  background: radial-gradient(
    closest-side,
    rgb(255 216 178 / 0.3),
    rgb(255 206 170 / 0.09) 62%,
    transparent
  );
  pointer-events: none;
}

/* An empty slide: warm, brightest in the middle, not quite rectangular – the projector stands on a
   beer crate and looks up. */
.projection__light {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(90% 110% at 50% 45%, transparent 45%, rgb(158 104 40 / 0.34)), var(--lamp);
  clip-path: polygon(0 0, 100% 0.8%, 98.7% 100%, 1.3% 99.4%);
}

/* the section's white ring would be invisible on the lit screen */
.projection__screen :focus-visible {
  outline-color: var(--c-ink);
}

.projection__text {
  position: relative;
  display: grid;
  gap: clamp(1rem, 2.2vw, 1.9rem);
}

.projection .section-title {
  font-size: clamp(3.1rem, 9.6vw, 8rem);
}

.projection .section-title span {
  white-space: nowrap;
}

/* Two lines from the start: the title begins narrow and would jump from one line to two */
@media (max-width: 479px) {
  .projection .section-title span {
    display: block;
  }
}

.projection__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1.1rem 2rem;
}

.projection .section-intro {
  font-weight: 560;
}

.projection__audience {
  position: absolute;
  inset: auto 0 -1px;
  min-height: 7.4rem;
  color: var(--c-night);
}

/* below the screen the jackets melt into the dark */
.projection__audience :deep(.seam--yoke) {
  display: none;
}

/* Lamp on, then everybody sits down. (v-reveal hides the block until it is scrolled into view.) */
.projection[data-reveal].is-revealed {
  animation: none;
}

.projection.is-revealed .projection__screen {
  animation: lamp-on 0.9s linear backwards;
}

.projection.is-revealed :deep(.audience__person) {
  animation: sit-down 0.9s var(--ease-spring) calc(0.35s + var(--i) * 0.09s) backwards;
}

/* main.css shortens animations but keeps their delays: without this, heads pop up one by one */
@media (prefers-reduced-motion: reduce) {
  .projection.is-revealed .projection__screen,
  .projection.is-revealed :deep(.audience__person) {
    animation: none;
  }
}

@keyframes lamp-on {
  0%,
  14%,
  26% {
    opacity: 0;
  }

  8%,
  20% {
    opacity: 0.55;
  }

  34% {
    opacity: 0.4;
  }

  100% {
    opacity: 1;
  }
}

@keyframes sit-down {
  from {
    transform: translateY(115%) rotate(5deg);
  }
}

/* --- Slide trays (the filter) ---------------------------------------------- */

.trays {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: 1.1rem 0.75rem;
  width: min(100% - 2 * var(--gutter), var(--container));
  margin: clamp(1.75rem, 3.5vw, 3rem) auto clamp(1.25rem, 2.4vw, 2rem);
}

.tray {
  display: grid;
  align-content: end;
  min-width: 9.5rem;
  padding: 0;
  border: 0;
  background: none;
  color: #fff;
  text-align: left;
}

/* the slides seen from above: one edge per photo */
.tray__slides {
  display: flex;
  gap: 5px;
  height: 18px;
  padding-inline: 10px;
  overflow: hidden;
}

.tray__slides span {
  flex: 0 1 6px;
  height: 22px;
  border-radius: 1px 1px 0 0;
  background: #6d80ad;
  transform: translateY(7px);
  transition:
    transform 0.35s var(--ease-out) calc(var(--i) * 18ms),
    background-color 0.35s calc(var(--i) * 18ms);
}

.tray__label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  min-height: 48px;
  padding: 0.3rem 0.7rem 0.35rem;
  border-radius: 2px 2px var(--radius-sign) var(--radius-sign);
  background: #1b2f63;
  box-shadow: inset 0 3px 0 rgb(0 0 0 / 0.28);
  transition:
    background-color 0.25s,
    color 0.25s;
}

.tray__label .hand {
  font-size: 1.55rem;
}

.tray__count {
  font-size: 0.95rem;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
}

.tray.is-active .tray__label {
  background: var(--lamp);
  color: var(--c-night);
  box-shadow: inset 0 3px 0 rgb(158 104 40 / 0.35);
}

.tray.is-active .tray__slides span {
  background: var(--lamp);
  transform: translateY(1px);
}

@media (hover: hover) {
  .tray:not(.is-active):hover .tray__slides span {
    background: #c3cfea;
    transform: translateY(1px);
  }

  .tray:not(.is-active):hover .tray__label {
    background: #274183;
  }
}

/* --- The photos -------------------------------------------------------------
   Phones: a grid of full-width photos and pairs, the caption under the photo like on a black album
   page. From 700px on: one composed wall, placed by the numbers from utils/mosaic.js. */

.mosaic {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.35rem 5px;
  width: calc(100% - 2 * var(--edge));
  max-width: 140rem;
  margin: 0 auto;
}

.tile {
  grid-column: span 2;
  min-width: 0;
}

.tile[data-paired='true'] {
  grid-column: span 1;
}

.tile__btn {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: #fff;
  text-align: left;
  cursor: zoom-in;
}

.tile__btn:focus-visible {
  z-index: 2;
  outline-offset: 2px;
  border-radius: 0;
}

/* full-bleed on phones: a frame around the outside would be cut off at the screen edge */
@media (max-width: 699px) {
  .tile__btn:focus-visible {
    outline-color: transparent; /* stays for forced colours */
  }

  /* drawn above the photo; the dark ring makes the white one visible on snow */
  .tile__btn:focus-visible::after {
    content: '';
    position: absolute;
    inset: 0 0 -8px;
    box-shadow:
      inset 0 0 0 3px #fff,
      inset 0 0 0 6px var(--c-night);
    pointer-events: none;
  }
}

.tile__photo {
  --rimg-bg: #16264f;
  position: relative;
  display: block;
  aspect-ratio: var(--ratio);
}

.tile[data-paired='true'] .tile__photo {
  aspect-ratio: 3 / 4;
}

/* what a slide does to the wall behind it: its own colours, far out of focus */
.tile__spill {
  position: absolute;
  inset: -4%;
  background-size: cover;
  background-position: center;
  filter: blur(22px) saturate(1.5);
  opacity: 0.32;
}

.tile__caption {
  display: block;
  position: relative;
  padding: 0.55rem 0.9rem 0;
  font-size: 1.35rem;
  line-height: 1.08;
  text-wrap: balance;
}

.tile[data-paired='true'] .tile__caption {
  padding-inline: 0.75rem 0.4rem;
  font-size: 1.15rem;
}

/* a slide drops in front of the lamp: first the light, then the picture */
.tile[data-reveal].is-revealed {
  animation: slide-drop 0.55s var(--ease-out) backwards;
}

.tile[data-reveal].is-revealed .tile__photo::after {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--lamp);
  opacity: 0;
  animation: slide-light 0.75s ease-out backwards;
  pointer-events: none;
}

@keyframes slide-drop {
  from {
    translate: 0 -22px;
  }
}

@keyframes slide-light {
  from {
    opacity: 0.95;
  }
}

@media (min-width: 700px) {
  .mosaic {
    display: block;
    position: relative;
    aspect-ratio: 100 / var(--m-height);
  }

  .tile {
    position: absolute;
    left: var(--m-x);
    top: var(--m-y);
    width: var(--m-w);
    height: var(--m-h);
  }

  .tile__btn,
  .tile[data-paired] .tile__photo {
    height: 100%;
    aspect-ratio: auto;
  }

  .tile[data-paired] .tile__caption {
    --fade: 4.5rem;
    position: absolute;
    inset: auto 0 0;
    padding: var(--fade) 1.1rem 0.95rem;
    /* dark enough for white text on snow up to the first line, however many there are */
    background: linear-gradient(
      to top,
      rgb(5 11 28 / 0.88),
      rgb(5 11 28 / 0.72) calc(100% - var(--fade)),
      rgb(5 11 28 / 0.3) calc(100% - var(--fade) * 0.45),
      transparent
    );
    font-size: clamp(1.3rem, 1.75vw, 2rem);
  }
}

@media (min-width: 1024px), (min-width: 700px) and (max-height: 500px) {
  .mosaic {
    aspect-ratio: 100 / var(--l-height);
  }

  .tile {
    left: var(--l-x);
    top: var(--l-y);
    width: var(--l-w);
    height: var(--l-h);
  }
}

/* phones on their side: the same wall, but some tiles are hardly higher than a caption */
@media (min-width: 700px) and (max-height: 500px) {
  .tile[data-paired] .tile__caption {
    --fade: 2.4rem;
    padding-inline: 0.8rem;
    padding-bottom: 0.6rem;
    font-size: 1.1rem;
  }
}

/* With a mouse the wall stays free of text; pointing at a photo dims the others like a room */
@media (hover: hover) and (min-width: 700px) {
  .tile__caption {
    opacity: 0;
    transform: translateY(10px);
    transition:
      opacity 0.25s ease,
      transform 0.45s var(--ease-out);
  }

  .tile__btn:hover .tile__caption,
  .tile__btn:focus-visible .tile__caption {
    opacity: 1;
    transform: none;
  }

  .tile__photo,
  .tile__spill {
    transition: opacity 0.45s ease;
  }

  .mosaic:has(.tile__btn:hover) .tile:not(:hover, :has(:focus-visible)) .tile__photo {
    opacity: 0.42;
  }

  .mosaic:has(.tile__btn:hover) .tile:not(:hover) .tile__spill {
    opacity: 0;
  }

  .tile:has(.tile__btn:hover) {
    z-index: 1;
  }

  .tile__btn:hover .tile__spill {
    opacity: 0.85;
  }
}

/* --- Instagram ------------------------------------------------------------- */

.more {
  position: relative;
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 1.5rem clamp(1.5rem, 4vw, 3.5rem);
  width: min(100% - 2 * var(--gutter), var(--container));
  margin: clamp(3.5rem, 7vw, 6rem) auto 0;
}

.more__title {
  margin-bottom: 0.35rem;
  font-size: clamp(2.1rem, 4.2vw, 3.4rem);
  line-height: 1;
}

/* three framed slides, still out of focus */
.more__slides {
  position: relative;
  width: 11.5rem;
  height: 7.5rem;
}

.mount {
  position: absolute;
  inset: 0.4rem auto auto 0;
  display: grid;
  place-items: center;
  width: 6.4rem;
  aspect-ratio: 1;
  border-radius: 4px;
  background: #efe7d6;
  box-shadow: 0 10px 22px -8px rgb(0 0 0 / 0.7);
  transform: rotate(-9deg);
  transition: transform 0.5s var(--ease-spring);
}

.mount span {
  width: 74%;
  aspect-ratio: 3 / 2;
  border-radius: 2px;
  background-size: cover;
  background-position: center;
  filter: saturate(1.35);
}

.mount:nth-child(2) {
  transform: translateX(2.2rem) rotate(3deg);
}

.mount:nth-child(3) {
  transform: translate(4.5rem, 0.2rem) rotate(11deg);
}

.more:has(a:hover) .mount:nth-child(1) {
  transform: translateX(-0.7rem) rotate(-15deg);
}

.more:has(a:hover) .mount:nth-child(3) {
  transform: translate(5.6rem, 0.2rem) rotate(17deg);
}

@media (max-width: 899px) {
  .more {
    grid-template-columns: 1fr;
    justify-items: start;
  }
}

@media (max-width: 699px) {
  .projection__audience {
    inset-inline: calc(-1 * var(--gutter));
  }

  /* hardly any wall left to glow on, but every blur costs time while scrolling */
  .tile__spill {
    display: none;
  }

  .trays {
    display: grid;
    grid-template-columns: 1fr 1fr auto;
    gap: 0.8rem 0.35rem;
  }

  .tray {
    min-width: 0;
  }

  .tray:first-child {
    grid-column: 1 / -1;
  }

  .tray:first-child .tray__slides {
    justify-content: space-between;
  }

  .tray__label {
    gap: 0.3rem;
    padding-inline: 0.55rem;
  }

  .tray__label .hand {
    font-size: clamp(1.15rem, 5.4vw, 1.4rem);
  }
}

@media (max-width: 374px) {
  .tray__label {
    padding-inline: 0.45rem;
  }
}
</style>

<style>
/* Another tray: the slides travel to their new places, the rest of the page just switches */
.is-changing-tray::view-transition-group(*) {
  animation-duration: 0.5s;
  animation-timing-function: cubic-bezier(0.2, 0.7, 0.2, 1);
}

.is-changing-tray::view-transition-old(root) {
  display: none;
}

.is-changing-tray::view-transition-new(root) {
  animation: none;
}
</style>
