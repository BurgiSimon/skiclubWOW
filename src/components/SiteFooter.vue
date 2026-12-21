<script setup>
// The end of the descent: Kestenholz at night, 450 m, zero lifts. The panorama is painted on
// canvas (components/footer/), everything you can read or press is HTML on top of it.
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import BootIcon from './brand/BootIcon.vue'
import { altitudeAt } from '@/composables/useDescent.js'
import { useNow } from '@/composables/useNow.js'
import { useReducedMotion } from '@/composables/useReducedMotion.js'
import { club, instagramUrl, navLinks } from '@/data/club.js'
import { BOTTOM_M, TOP_M } from '@/terrain/constants.js'
import { lit } from '@/utils/led.js'

const now = useNow()
const year = computed(() => now.value.getFullYear())
const climb = TOP_M - BOTTOM_M
const lifts = 'Lifte: 0'
const place = club.place.replace(' ', '\u00a0')

// Snow on the upper edge of the boards, in three different shapes
const CAPS = [
  'M4 12C-1 12-1 6 5 5c14-3 30-1 47-2s40 1 60-1 46-2 64 0c10 1 24 1 24 6s-7 4-13 4c-10 0-14 3-24 2s-22-3-36-2-22 4-34 3-26-4-40-3-26 2-38 1-7-1-11-1Z',
  'M3 11c-4-1-4-6 2-7 20-4 38 0 58-2s34-1 52 0 40-1 58 0 26 2 26 6-6 5-14 4-18 4-28 3-20-4-34-3-24 1-36 3-24-3-36-3-20 3-30 2-10-2-18-3Z',
  'M5 12C0 13-2 7 4 5c12-4 34-3 50-2s36-2 54-2 42 2 60 1 32 2 32 6-8 4-16 5-16-2-28-1-18 4-30 3-22-3-34-3-26 2-40 1-20 3-30 2-11-3-17-3Z',
]

const root = useTemplateRef('root')
const still = useTemplateRef('still')
const live = useTemplateRef('live')
const field = useTemplateRef('field')
const claim = useTemplateRef('claim')
const post = useTemplateRef('post')
const facts = useTemplateRef('facts')

const reducedMotion = useReducedMotion()
const painted = ref(false)
const playing = ref(true)
/** Altitude of each section, as the header's altimeter will show it on arrival. */
const altitudes = ref({})

let scene = null
let approach = null
let presence = null
let resizeObserver = null
let resizeTimer = 0
let onScreen = false
let measured = ''
let unmounted = false

function abfahrt() {
  window.dispatchEvent(new CustomEvent('skiclub:abfahrt'))
}

function measureAltitudes() {
  const max = document.documentElement.scrollHeight - window.innerHeight
  if (max <= 0) return
  altitudes.value = Object.fromEntries(
    navLinks.flatMap(({ id }) => {
      const el = document.getElementById(id)
      if (!el) return []
      const top = el.getBoundingClientRect().top + window.scrollY
      return [[id, Math.round(altitudeAt(Math.min(1, top / max)) / 5) * 5]]
    }),
  )
}

/** The picture follows the page: horizon, snow bank and church stand where the content leaves room. */
async function layout() {
  if (!scene) return
  const box = root.value.getBoundingClientRect()
  const rect = (el) => {
    const r = el.value.getBoundingClientRect()
    return { top: r.top - box.top, bottom: r.bottom - box.top, left: r.left, right: r.right }
  }
  const { width, height } = box
  const scale = Math.min(1.35, Math.max(0.58, width / 1500))
  const postLeft = rect(post).left
  const wide = rect(post).top < rect(field).top // signpost next to the village, not below it
  const church = wide ? Math.max(width * 0.51, rect(claim).right + 78 * scale) : width * 0.58
  const next = {
    width: Math.round(width),
    height: Math.round(height),
    horizon: Math.round(rect(field).top),
    bank: Math.round(rect(field).bottom),
    dusk: Math.round(rect(facts).top),
    church: Math.round(church),
    moon: Math.round(
      wide
        ? Math.max(church + 30 * scale, Math.min(church + 172 * scale, postLeft - 62 * scale))
        : church + 172 * scale,
    ),
    scale,
  }
  const key = JSON.stringify(next)
  if (key === measured) return
  measured = key
  if (!(await scene.resize(next)) || unmounted) return
  painted.value = true
  run()
}

function run() {
  const go = onScreen && playing.value && !reducedMotion.value && !document.hidden
  if (go) scene?.play()
  else scene?.pause()
}

async function prepare() {
  const module = await import('./footer/nightScene.js').catch(() => null)
  // without the painting (offline after a deploy, say) the plain night sky stays
  if (!module || unmounted || scene) return
  const { createNightScene } = module
  scene = createNightScene({ still: still.value, live: live.value })
  layout()
  document.fonts?.ready.then(layout)
  resizeObserver = new ResizeObserver(() => {
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(layout, 160)
  })
  resizeObserver.observe(root.value)
}

watch([playing, reducedMotion], run)

onMounted(() => {
  // Paint one screen ahead …
  approach = new IntersectionObserver(
    (entries) => {
      if (!entries.at(-1).isIntersecting) return
      approach.disconnect()
      measureAltitudes()
      prepare()
    },
    { rootMargin: '0px 0px 100% 0px' },
  )
  approach.observe(root.value)
  // … and animate only what is really visible
  presence = new IntersectionObserver((entries) => {
    onScreen = entries.at(-1).isIntersecting
    if (onScreen) measureAltitudes()
    run()
  })
  presence.observe(live.value)
  document.addEventListener('visibilitychange', run)
})

onBeforeUnmount(() => {
  unmounted = true
  clearTimeout(resizeTimer)
  approach?.disconnect()
  presence?.disconnect()
  resizeObserver?.disconnect()
  scene?.pause()
  document.removeEventListener('visibilitychange', run)
})
</script>

<template>
  <footer ref="root" class="footer" :class="{ 'is-painted': painted }">
    <div
      class="footer__picture"
      role="img"
      aria-label="Kestenholz bei Nacht: vorne ein verschneites Feld, auf dem ein Pistenbully seine Bahnen zieht, dahinter das Dorf mit dem Zwiebelturm der Kirche und hellen Fenstern, zuhinterst der lange, flache Jura mit dem Mond."
    >
      <canvas ref="still" class="footer__still" />
      <canvas ref="live" class="footer__live" />
    </div>

    <div class="footer__stage container">
      <!-- the church keeps clear of the headline, also once that has grown to its full width -->
      <h2 v-reveal:title class="footer__claim display" lang="gsw" @animationend="layout">
        <span>Mer gseh</span> <span>üs uf de</span> <span ref="claim">Pischte!</span>
      </h2>

      <div ref="field" class="footer__field">
        <div class="station">
          <svg class="station__lamps" viewBox="0 0 248 46" aria-hidden="true" focusable="false">
            <g v-for="x in [58, 190]" :key="x" :transform="`translate(${x} 0)`">
              <path class="station__arm" d="M0 46V17C0 7 6 4 15 6" />
              <path class="station__shade" d="M9 4l15 5-5 11L5 13z" />
              <path class="station__bulb" d="M5 13l14 7-1.6 3.4L3.6 16.4z" />
            </g>
          </svg>
          <div class="station__board">
            <p class="station__name display">Talstation</p>
            <p class="station__led led led-board">
              <span aria-hidden="true">{{ lit(lifts) }}</span>
              <span class="visually-hidden">{{ lifts }}</span>
            </p>
          </div>
        </div>
      </div>

      <nav ref="post" class="post" aria-label="Wegweiser">
        <p class="post__plate">
          <span>{{ club.place }}</span> <span>{{ BOTTOM_M }} m</span>
          <svg
            class="post__snow"
            viewBox="0 0 200 16"
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
          >
            <path :d="CAPS[1]" />
          </svg>
        </p>
        <ul role="list" class="post__boards">
          <li class="post__item post__item--right post__item--summit">
            <a href="#start" class="post__board">
              <span class="post__label" lang="gsw">Zrügg uf e Gipfel</span>
              <span class="post__metres">+{{ climb }} m</span>
              <svg
                class="post__snow"
                viewBox="0 0 200 16"
                preserveAspectRatio="none"
                aria-hidden="true"
                focusable="false"
              >
                <path :d="CAPS[2]" />
              </svg>
            </a>
          </li>
          <li
            v-for="(link, index) in navLinks"
            :key="link.id"
            class="post__item"
            :class="index % 2 ? 'post__item--right' : 'post__item--left'"
          >
            <a :href="`#${link.id}`" class="post__board">
              <span class="post__label">{{ link.label }}</span>
              <span v-if="altitudes[link.id]" class="post__metres">{{ altitudes[link.id] }} m</span>
              <svg
                class="post__snow"
                viewBox="0 0 200 16"
                preserveAspectRatio="none"
                aria-hidden="true"
                focusable="false"
              >
                <path :d="CAPS[index % CAPS.length]" />
              </svg>
            </a>
          </li>
        </ul>
      </nav>

      <figure class="footer__words">
        <blockquote class="hand" lang="gsw">«Geil siter aui do gse!»</blockquote>
        <figcaption>Schlusswort der GV 2026</figcaption>
        <svg class="skis" viewBox="0 0 92 190" aria-hidden="true" focusable="false">
          <ellipse class="skis__shade" cx="40" cy="178" rx="40" ry="8" />
          <g transform="rotate(-5 30 176)">
            <path class="skis__a" d="M24 176V22c0-7 2-13 6-17 4 4 6 10 6 17v154z" />
            <path class="skis__mark" d="M26 40h8l-4 9 4 9h-8l4-9z" />
            <path class="skis__binding" d="M22 88h16v13H22zm2 21h12v13H24z" />
          </g>
          <g transform="rotate(7 56 176)">
            <path class="skis__b" d="M50 176V26c0-7 2-13 6-17 4 4 6 10 6 17v150z" />
            <path class="skis__stripe" d="M55 34h2v40h-2zm0 100h2v24h-2z" />
            <path class="skis__binding" d="M48 92h16v13H48zm2 21h12v13H50z" />
          </g>
          <path class="skis__snow" d="M8 180c6-12 20-13 32-11 14-5 32-1 40 11-20 6-54 6-72 0z" />
        </svg>
      </figure>

      <div ref="facts" class="footer__facts">
        <div class="footer__club">
          <p class="footer__about">
            {{ club.name }}, gegründet {{ club.founded }} in {{ place }}. Zuerst waren wir
            {{ club.founders }}, heute sind wir {{ club.members }}. Lifte: unverändert.
          </p>
          <div class="footer__contact">
            <h3 class="footer__label">Kontakt</h3>
            <p v-if="club.contact.email">
              <a :href="`mailto:${club.contact.email}`" class="btn btn--light">
                <AppIcon name="mail" /> {{ club.contact.email }}
              </a>
            </p>
            <p v-else-if="instagramUrl">Fragen, Fotos, Fondue-Einladungen:</p>
            <p v-else>Kontaktadresse folgt. Bis dahin findest du uns an jedem Anlass.</p>
            <a
              v-if="instagramUrl"
              :href="instagramUrl"
              class="btn btn--light"
              rel="noopener"
              target="_blank"
            >
              <AppIcon name="instagram" />
              <span
                ><span class="visually-hidden">Instagram </span>@{{ club.contact.instagram
                }}<span class="visually-hidden"> (öffnet in neuem Tab)</span></span
              >
            </a>
          </div>
        </div>

        <div class="footer__egg">
          <button type="button" class="footer__boot" @click="abfahrt">
            <BootIcon />
            <span class="visually-hidden">Geheime Abfahrt starten</span>
          </button>
          <p class="footer__hint">
            Psst:
            <span class="footer__keys"
              >Tipp <kbd>s</kbd> <kbd>k</kbd> <kbd>i</kbd><br />
              – oder gib </span
            ><span class="footer__touch">Gib </span>dem Schuh einen Schubs.
          </p>
        </div>
      </div>

      <div class="footer__bottom">
        <p>© {{ year }} {{ club.name }}. Keine Cookies, kein Tracking.</p>
        <button type="button" class="footer__pause" @click="playing = !playing">
          <AppIcon :name="playing ? 'pause' : 'play'" />
          {{ playing ? 'Pistenbully anhalten' : 'Pistenbully starten' }}
        </button>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.footer {
  --post-w: 27rem;
  position: relative;
  isolation: isolate;
  overflow: hidden;
  color: #fff;
  /* roughly the painting's colours, until it is there (or without JavaScript) */
  background: linear-gradient(
    #071029,
    #0b1838 18%,
    #17356f 34%,
    #3f74b8 47%,
    #7ea4d6 50%,
    #37609f 66%,
    #8fb2de 70%,
    #1c3f80 84%,
    #0b1838
  );
}

/* The ticket counter above ends like a ticket: torn off along the perforation */
.footer::before {
  content: '';
  position: absolute;
  inset: -1px 0 auto;
  z-index: 3;
  height: 15px;
  background: radial-gradient(circle at 13px 15px, transparent 7.5px, var(--c-red) 8.2px) 0 0 / 26px
    15px repeat-x;
}

.footer__picture {
  position: absolute;
  inset: 0;
  z-index: -1;
  opacity: 0;
  transition: opacity 0.6s;
}

.is-painted .footer__picture {
  opacity: 1;
}

.footer__still,
.footer__live {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  max-width: none;
}

.footer__still {
  height: 100%;
}

.footer__stage {
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--post-w);
  grid-template-rows: auto clamp(190px, 15.5vw, 290px) auto auto auto;
  column-gap: 2rem;
}

/* --- Sky ------------------------------------------------------------------ */

.footer__claim {
  grid-area: 1 / 1;
  /* below: room for the ridge and the roofs */
  padding: clamp(4.5rem, 6vw, 7rem) 0 clamp(13rem, 13.5vw, 16.5rem);
  font-size: clamp(2.9rem, 7.2vw, 7.2rem);
  line-height: 1.02; /* room for the g above the ü */
}

.footer__claim span {
  display: block;
  width: fit-content;
  white-space: nowrap;
}

/* --- Field: the valley station --------------------------------------------- */

.footer__field {
  grid-area: 2 / 1 / auto / -1;
  position: relative;
  pointer-events: none;
}

.station {
  position: absolute;
  left: 0;
  bottom: -2.4rem;
  width: 15.5rem;
  padding-bottom: 4.4rem;
}

/* light on the snow around it */
.station::before {
  content: '';
  position: absolute;
  inset: auto -5rem -1.6rem;
  height: 7rem;
  background: radial-gradient(closest-side, rgb(255 226 160 / 0.62), rgb(255 226 160 / 0));
  mix-blend-mode: soft-light;
}

/* two posts */
.station::after {
  content: '';
  position: absolute;
  inset: 6rem 1.5rem 0;
  z-index: -1;
  background:
    radial-gradient(closest-side, #eef5fc 40%, rgb(238 245 252 / 0)) 0 100% / 39px 13px,
    radial-gradient(closest-side, #eef5fc 40%, rgb(238 245 252 / 0)) 100% 100% / 39px 13px,
    linear-gradient(90deg, #2c4a86, #0b1838 60%) 15px 0 / 9px calc(100% - 6px),
    linear-gradient(90deg, #2c4a86, #0b1838 60%) calc(100% - 15px) 0 / 9px calc(100% - 6px);
  background-repeat: no-repeat;
}

.station__lamps {
  position: relative;
  z-index: 1;
  display: block;
  width: 100%;
  margin-bottom: -5px;
}

.station__arm {
  fill: none;
  stroke: #0b1838;
  stroke-width: 3.4;
}

.station__shade {
  fill: #0b1020;
}

.station__bulb {
  fill: #fff6dc;
  filter: drop-shadow(0 0 5px #ffd98f);
}

.station__board {
  padding: 0.85rem 0.7rem 0.7rem;
  border-radius: var(--radius-sign);
  background:
    radial-gradient(7rem 6.5rem at 27% -8%, #fffdf4, rgb(255 240 205 / 0.55) 45%, transparent 75%),
    radial-gradient(7rem 6.5rem at 81% -8%, #fffdf4, rgb(255 240 205 / 0.55) 45%, transparent 75%),
    linear-gradient(#dfe5ea, #9fb0c8);
  box-shadow:
    inset 0 -2px 0 rgb(11 24 56 / 0.3),
    0 14px 24px -10px rgb(7 16 41 / 0.7);
  color: var(--c-ink);
  text-align: center;
}

.station__name {
  font-size: 1.95rem;
  line-height: 1;
}

.station__led {
  margin-top: 0.6rem;
  padding: 0.4rem 0.5rem 0.35rem;
  font-size: 1.6rem;
}

/* --- Signpost -------------------------------------------------------------- */

.post {
  grid-area: 1 / 2 / 3 / 3;
  align-self: end;
  position: relative;
  margin-bottom: -5.5rem;
  padding-bottom: 6rem;
  perspective: 1100px;
}

/* pole */
.post::before {
  content: '';
  position: absolute;
  inset: -1rem auto 0 calc(50% - 6px);
  width: 12px;
  border-radius: 6px 6px 0 0;
  background: linear-gradient(90deg, #5f7ba6, #dfe9f5 38%, #8aa3c8 62%, #3b5688);
}

/* the snow it stands in */
.post::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -0.6rem;
  width: 6rem;
  height: 1.7rem;
  translate: -50%;
  border-radius: 50%;
  background: radial-gradient(closest-side, #e6f0fa 30%, #a4c1e4 70%, rgb(164 193 228 / 0));
}

.post__plate {
  position: relative;
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  width: 15.5rem;
  margin: 0 auto 0.9rem;
  padding: 0.45rem 0.8rem;
  border-radius: 2px;
  background: linear-gradient(#fff, #dbe6f2);
  color: var(--c-ink);
  font-weight: 750;
  line-height: 1.25;
  box-shadow: 0 3px 0 -1px #7d93b5;
}

.post__boards {
  display: grid;
  gap: 0.55rem;
  margin: 0;
}

.post__item {
  position: relative;
  width: 68%;
  --tip: 1.35rem;
}

.post__item--right {
  justify-self: end;
}

.post__board {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  min-height: 46px;
  padding: 0.35rem 2rem 0.35rem 1.1rem;
  color: var(--c-ink);
  font-size: 1.12rem;
  font-weight: 750;
  line-height: 1.1;
  text-decoration: none;
  white-space: nowrap;
  transform-origin: 26% 50%;
  transform: rotateY(-13deg);
  transition: transform 0.45s var(--ease-spring);
}

.post__item--left .post__board {
  padding: 0.35rem 1.1rem 0.35rem 2rem;
  transform-origin: 74% 50%;
  transform: rotateY(13deg);
}

.post__board::before,
.post__board::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: linear-gradient(#ffdc4e, var(--c-yellow) 30%, #f0b800);
  clip-path: polygon(
    0 0,
    calc(100% - var(--tip)) 0,
    100% 50%,
    calc(100% - var(--tip)) 100%,
    0 100%
  );
}

/* thickness of the sheet metal */
.post__board::before {
  background: #8a6500;
  translate: 0 3px;
}

.post__item--left .post__board::before,
.post__item--left .post__board::after {
  clip-path: polygon(var(--tip) 0, 100% 0, 100% 100%, var(--tip) 100%, 0 50%);
}

/* A mountain trail: white-red-white tip */
.post__item--summit .post__board {
  gap: 0.5rem;
  padding-right: 3.75rem;
}

.post__item--summit {
  width: 80%;
}

.post__item--summit .post__board::after {
  background:
    linear-gradient(
      90deg,
      transparent calc(100% - 3.2rem),
      #fff 0 calc(100% - 2.15rem),
      var(--c-red) 0 calc(100% - 1.05rem),
      #fff 0
    ),
    linear-gradient(#ffdc4e, var(--c-yellow) 30%, #f0b800);
}

.post__metres {
  font-size: 0.92rem;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}

.post__snow {
  position: absolute;
  top: -7px;
  left: -2px;
  width: calc(100% - var(--tip) + 8px);
  height: 14px;
  fill: #fafdff;
  filter: drop-shadow(0 1.5px 0 rgb(98 137 191 / 0.75));
  pointer-events: none;
}

.post__item--left .post__snow {
  left: auto;
  right: -2px;
}

.post__plate .post__snow {
  width: calc(100% + 4px);
}

.post__board:hover,
.post__board:focus-visible,
.post__item--left .post__board:hover,
.post__item--left .post__board:focus-visible {
  transform: rotateY(0deg) scale(1.03);
}

/* --- Foreground ------------------------------------------------------------ */

.footer__words {
  grid-area: 3 / 1;
  position: relative;
  padding: 4.2rem 0 2.6rem;
}

/* Written into the snow with a ski pole: dark groove, lit lower edge */
.footer__words blockquote {
  width: fit-content;
  font-size: clamp(2.35rem, 5vw, 4.6rem);
  color: #17356f;
  text-shadow:
    0 0.028em 0 rgb(255 255 255 / 0.85),
    0 -0.022em 0 rgb(11 24 56 / 0.55);
  transform: rotate(-2.5deg);
  transform-origin: left;
}

.footer__words figcaption {
  margin: 0.7rem 0 0 0.3rem;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--c-ink);
}

.skis {
  position: absolute;
  right: -0.5rem;
  bottom: 2rem;
  width: 6rem;
}

.skis__shade {
  fill: rgb(11 24 56 / 0.35);
}

.skis__a {
  fill: #0b1020;
}

.skis__b {
  fill: var(--c-red);
}

.skis__mark {
  fill: var(--c-yellow);
}

.skis__stripe {
  fill: #fff;
}

.skis__binding {
  fill: #33466f;
}

.skis__b ~ .skis__binding {
  fill: #0b1020;
}

.skis__snow {
  fill: #dbe8f6;
}

.footer__facts {
  grid-area: 4 / 1 / auto / -1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--post-w);
  align-items: end;
  gap: 2rem;
  padding-block: 1rem 2.6rem;
}

.footer__about {
  max-width: 34rem;
  font-size: clamp(1.15rem, 1.6vw, 1.4rem);
  font-weight: 600;
  line-height: 1.42;
}

.footer__contact {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.8rem 1.2rem;
  margin-top: 1.4rem;
}

.footer__label {
  flex: 0 0 100%;
  margin-bottom: -0.4rem;
  font-size: 1.35rem;
  font-weight: 800;
  font-stretch: 112%;
  line-height: 1.2;
}

.footer__egg {
  display: flex;
  align-items: center;
  gap: 1rem;
  font-size: 0.98rem;
  line-height: 1.75;
  color: #cfdcf0;
}

.footer__boot {
  flex: none;
  display: grid;
  place-items: center;
  width: 6rem;
  height: 6rem;
  border: 0;
  background: none;
  color: #fff;
  font-size: 5.2rem;
  transform-origin: 70% 90%;
  transition: transform 0.45s var(--ease-spring);
}

.footer__boot:hover {
  transform: rotate(-12deg);
}

.footer__boot:active {
  transform: rotate(9deg) translateX(8px);
}

.footer__egg kbd {
  display: inline-grid;
  place-items: center;
  min-width: 1.65em;
  height: 1.65em;
  border-radius: 4px;
  background: #e6f0fa;
  box-shadow: 0 2px 0 #7d9ccb;
  font: inherit;
  font-weight: 750;
  line-height: 1;
  color: var(--c-ink);
}

.footer__bottom {
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 2rem;
  padding-bottom: max(1.5rem, env(safe-area-inset-bottom));
  font-size: 0.92rem;
  color: var(--c-muted-on-dark);
}

.footer__pause {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
  font-weight: 600;
  color: #fff;
}

.footer__pause:hover {
  text-decoration: underline;
  text-underline-offset: 0.25em;
}

.footer :focus-visible {
  outline-color: #fff;
}

/* The boards stand in front of snow, sheet metal and night sky: ink between two white lines */
.post__board:focus-visible {
  outline: 3px solid var(--c-ink);
  outline-offset: 2px;
  box-shadow: 0 0 0 7px #fff;
}

.footer__touch {
  display: none;
}

/* no keyboard at hand, no secret word */
@media (hover: none), (pointer: coarse) {
  .footer__keys {
    display: none;
  }

  .footer__touch {
    display: inline;
  }
}

@media (prefers-reduced-motion: reduce) {
  .footer__pause {
    display: none; /* nothing moves anyway */
  }
}

@media (max-width: 1099px) {
  .footer {
    --post-w: 23.5rem;
  }
}

@media (max-width: 1279px) {
  .skis {
    display: none;
  }
}

@media (max-width: 899px) {
  .footer {
    --post-w: 20.5rem;
  }

  .post__item--summit {
    width: 90%;
  }

  .station {
    width: 13rem;
  }

  .station__name {
    font-size: 1.65rem;
  }

  .footer__words blockquote {
    font-size: 2.1rem;
  }
}

@media (max-width: 699px) {
  .footer {
    --post-w: 27rem;
  }

  .footer__stage {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto clamp(210px, 32vw, 260px) auto auto auto auto;
  }

  .footer__field,
  .footer__facts,
  .footer__words,
  .post {
    grid-area: auto;
  }

  .footer__claim {
    padding-bottom: 12.5rem;
  }

  .post {
    width: 100%;
    max-width: var(--post-w);
    margin: 4.4rem auto 0;
  }

  .footer__facts {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 599px) {
  .station {
    width: 11.4rem;
    padding-bottom: 3.6rem;
  }

  .station::after {
    inset: 5rem 0.8rem 0;
  }

  .station__board {
    padding: 0.7rem 0.5rem 0.5rem;
  }

  .station__name {
    font-size: 1.45rem;
  }

  .station__led {
    margin-top: 0.45rem;
    font-size: 1.2rem;
  }

  .post__item--summit {
    width: 88%;
  }

  .footer__words blockquote {
    font-size: clamp(2rem, 9.6vw, 2.9rem);
  }
}
</style>
