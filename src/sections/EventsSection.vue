<script setup>
// The agenda as a trail map. The 3D mountain stays in place while the day passes scroll by; the
// camera flies to the run of whichever pass is in focus. All content is ordinary HTML in reading
// order – the map only illustrates it.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import EventPass from '@/components/EventPass.vue'
import PisteBadge from '@/components/PisteBadge.vue'
import ResponsiveImage from '@/components/ResponsiveImage.vue'
import { instagramUrl } from '@/data/club.js'
import { events, pendingEvents, PISTES } from '@/data/events.js'
import { photo } from '@/data/photos.js'
import { useNow } from '@/composables/useNow.js'
import { useRuns, useTerrain } from '@/composables/useTerrain.js'
import { useToast } from '@/composables/useUi.js'
import { clamp, easeInOut, lerp } from '@/terrain/math.js'
import MotionToggle from '@/terrain/MotionToggle.vue'
import { LIFT, VILLAGE } from '@/terrain/resort.js'
import { dateParts, splitByDate } from '@/utils/date.js'
import { calendarSubscription, downloadCalendar } from '@/utils/ics.js'

const now = useNow()
const { show } = useToast()
const featuredImage = photo('skitag-grat')
const agendaYear = Math.max(...events.map((event) => Number(event.date.slice(0, 4))))

/* --- filter --- */

const FILTERS = [
  { id: 'alle', label: 'Alle' },
  { id: 'public', label: 'Öffentlich' },
  { id: 'members', label: 'Mitglieder' },
]
const filter = ref('alle')

function matches(event) {
  if (filter.value === 'public') return event.public
  if (filter.value === 'members') return !event.public
  return true
}

const split = computed(() => splitByDate(events, now.value))
const nextId = computed(() => split.value.upcoming[0]?.id)
const upcoming = computed(() => split.value.upcoming.filter(matches))
const pending = computed(() => pendingEvents.filter(matches))
const listed = computed(() => [...upcoming.value, ...pending.value])
const past = computed(() => split.value.past.filter(matches).reverse())

function count(id) {
  const all = [...split.value.upcoming, ...pendingEvents]
  if (id === 'alle') return all.length
  return all.filter((event) => event.public === (id === 'public')).length
}

const NUMBERS = ['', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht']
const pistes = computed(() => {
  const all = count('alle')
  return `${NUMBERS[all] ?? all} ${all === 1 ? 'Piste' : 'Pisten'}`.trim()
})

const nothing = computed(
  () =>
    `Im Moment steht kein ${filter.value === 'public' ? 'öffentlicher' : 'interner'} Anlass an.`,
)
const announced = ref('') // for screen readers, once somebody has used the filter

function applyFilter(id) {
  filter.value = id
  const { length } = listed.value
  announced.value = length ? `${length} ${length === 1 ? 'Anlass' : 'Anlässe'}` : nothing.value
}

/* --- calendar --- */

const subscription = ref(null)
const calendarRef = ref(null)

function onCalendarToggle() {
  if (calendarRef.value?.open) document.addEventListener('pointerdown', onPointerOutside)
  else document.removeEventListener('pointerdown', onPointerOutside)
}

function onPointerOutside(event) {
  if (calendarRef.value && !calendarRef.value.contains(event.target)) calendarRef.value.open = false
}

function onCalendarFocusout({ currentTarget, relatedTarget }) {
  if (relatedTarget && !currentTarget.contains(relatedTarget)) currentTarget.open = false
}

/** Closed from the inside: the focus must not vanish together with the menu. */
function closeCalendar() {
  calendarRef.value.open = false
  calendarRef.value.querySelector('summary').focus()
}

function downloadAll() {
  if (downloadCalendar(split.value.upcoming, 'skiclub-kestenholz-agenda.ics')) {
    show('Agenda als Kalenderdatei heruntergeladen – einfach öffnen und importieren.', {
      icon: '📅',
    })
  }
  closeCalendar()
}

/* --- map --- */

const { runs, mainRun } = useRuns(now)
const canvasRef = ref(null)
const markersRef = ref(null)
const activeId = ref(null)
const activeRun = computed(() => runs.value.findIndex((run) => run.event.id === activeId.value))

const markers = computed(() =>
  listed.value
    .map((event) => {
      const index = runs.value.findIndex((run) => run.event.id === event.id)
      if (index < 0) return null
      return {
        id: event.id,
        index,
        piste: event.piste,
        title: event.title,
        when: event.date
          ? `${dateParts(event.date).day}. ${dateParts(event.date).month}`
          : event.when,
      }
    })
    .filter(Boolean),
)

const OVERVIEW = { x: 0.04, y: 0.13, z: 0.1, distance: 3.05, azimuth: 0, elevation: 33 }
const camera = { ...OVERVIEW }
let drawn = 0
let terrainRef = null
let covered = 0 // px on the right that the passes cover

/** Where the camera should be: the whole mountain, or looking down the active run. */
function destination() {
  const path = terrainRef?.paths[activeRun.value]
  if (!path) return OVERVIEW
  const middle = path[Math.round(path.length * 0.46)]
  const [first, last] = [path[0], path[path.length - 1]]
  const length = Math.hypot(last[0] - first[0], last[1] - first[1])
  return {
    x: middle[0],
    y: terrainRef.heightAt(...middle) * 0.92,
    z: middle[1],
    distance: 1.12 + length * 0.85,
    azimuth: clamp(middle[0] * 38, -30, 30),
    elevation: 30,
  }
}

function view(time, delta) {
  const goal = destination()
  // frame-rate independent easing; jumps straight there with reduced motion
  const ease = delta ? 1 - Math.pow(0.12, delta) : 1
  for (const key of Object.keys(camera)) camera[key] = lerp(camera[key], goal[key], ease)
  drawn = delta ? Math.min(1, drawn + delta / 2.6) : 1
  const { clientWidth: width, clientHeight: height } = canvasRef.value
  // the passes cover the right side on wide screens: centre the mountain in what is left
  const free = Math.max(1, width - covered)
  const ratio = free / Math.max(1, height)
  return {
    camera: {
      target: [camera.x, camera.y, camera.z],
      // narrow map: step back so the whole run stays in the picture
      distance: camera.distance * clamp(1.08 / ratio, 0.72, 1.5),
      shift: free / width - 1,
      azimuth: camera.azimuth + Math.sin(time * 0.16) * 3,
      elevation: camera.elevation,
    },
    sun: 0.95,
    map: 1,
    fog: [0.867, 0.914, 0.957],
    fogRange: [3.2, 6],
    drawn: easeInOut(drawn),
    selected: activeRun.value,
    pulse: delta ? (time * 0.32) % 1.25 : 1.25, // beyond the end of the run: no spot of light
    skierRun: activeRun.value < 0 ? mainRun.value : activeRun.value,
    time: time + 20,
  }
}

const liftEnd = LIFT.to
const labels = [
  { key: 'lift', at: liftEnd, lift: 0.06 },
  { key: 'village', at: [VILLAGE.x + 0.02, VILLAGE.z + 0.09], lift: 0 },
]

const FLAG_STEP = 28 // a cloth is 26 px high
const FLAG_SCALE = 1.18 // of the active flag, see .is-active
const poles = new Map()
const widths = new Map() // measured once, so that following the mountain never reads layout

function widthOf(key, el) {
  if (!widths.has(key)) widths.set(key, el.firstElementChild.offsetWidth)
  return widths.get(key)
}

/** HTML labels follow their spot on the mountain. */
function onFrame(terrain) {
  terrainRef = terrain
  const root = markersRef.value
  if (!root) return
  const { clientWidth, clientHeight } = root
  const right = clientWidth - covered - (covered ? 24 : 8)
  const put = (el, key, x, z, lift) => {
    const spot = terrain.project(x, z, lift)
    if (!el || !spot) return null
    const away =
      spot.hidden || spot.x < 14 || spot.y < 40 || spot.x > right || spot.y > clientHeight - 14
    el.classList.toggle('is-away', away)
    if (away) return null
    el.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px)`
    // no room to the right: the cloth slides to the other side of its pole
    const width = widthOf(key, el)
    const slide = clamp(width - (right - spot.x) / FLAG_SCALE, 0, width)
    el.style.setProperty('--slide', `${slide.toFixed(1)}px`)
    return { x: spot.x - slide, y: spot.y, width }
  }
  const taken = []
  const isFree = (spot, bottom) =>
    bottom > FLAG_STEP &&
    !taken.some(
      (o) =>
        spot.x < o.x + o.width + 6 &&
        spot.x + spot.width + 6 > o.x &&
        Math.abs(bottom - o.bottom) < FLAG_STEP,
    )
  // flags that would cover each other get a longer pole; the active one chooses first
  const order = [...markers.value].sort(
    (a, b) => (b.id === activeId.value) - (a.id === activeId.value) || a.index - b.index,
  )
  for (const marker of order) {
    const el = root.querySelector(`[data-marker="${marker.id}"]`)
    const path = terrain.paths[marker.index]
    const [x, z] = path[Math.round(path.length * 0.3)]
    const spot = put(el, `${marker.id}-${marker.id === activeId.value}`, x, z, 0.012)
    if (!spot) continue
    const height = (level) => spot.y - 26 - level * FLAG_STEP
    const level = [0, 1, 2, 3, 4].find((n) => isFree(spot, height(n)))
    // no free spot in the sky: better one flag less than an unreadable pile
    el.classList.toggle('is-away', level === undefined)
    if (level === undefined) continue
    if (level !== (poles.get(marker.id) ?? 0)) {
      poles.set(marker.id, level)
      el.style.setProperty('--pole', `${26 + level * FLAG_STEP}px`)
    }
    // a cloth covers the poles of the flags above it, so nothing runs through the words
    el.style.setProperty('--z', Math.round(height(level)))
    taken.push({ x: spot.x, width: spot.width, bottom: height(level) })
  }
  for (const { key, at, lift } of labels) {
    const el = root.querySelector(`[data-label="${key}"]`)
    const spot = put(el, key, ...at, lift)
    if (!spot) continue
    if (!isFree(spot, spot.y - 6)) el.classList.add('is-away')
    el.style.setProperty('--z', Math.round(spot.y))
  }
}

const { status, calm, invalidate } = useTerrain(canvasRef, {
  runs: () => runs.value,
  view,
  onFrame,
})

/* --- which pass is in focus --- */

const listRef = ref(null)
let observer = null
const inFocus = new Set()

/**
 * Nothing on the line, i.e. in a gap: the camera stays where it is and flies straight on to the next
 * run. The whole mountain only appears above the first pass and below the last one.
 */
function passed(line) {
  const passes = [...(listRef.value?.querySelectorAll('[data-event]') ?? [])]
  const y = window.innerHeight * line
  const above = passes.filter((el) => el.getBoundingClientRect().top < y)
  return above.length < passes.length ? (above.at(-1)?.dataset.event ?? null) : null
}

function observePasses() {
  observer?.disconnect()
  inFocus.clear()
  // the line a pass has to cross: the middle of the free area (below the map on phones)
  const stacked = window.innerWidth < 1024
  const line = stacked ? 0.69 : 0.51
  widths.clear()
  covered =
    stacked || !listRef.value ? 0 : window.innerWidth - listRef.value.getBoundingClientRect().left
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) inFocus.add(entry.target.dataset.event)
        else inFocus.delete(entry.target.dataset.event)
      }
      activeId.value = listed.value.find((event) => inFocus.has(event.id))?.id ?? passed(line)
    },
    { rootMargin: stacked ? '-68% 0px -30% 0px' : '-50% 0px -48% 0px' },
  )
  for (const el of listRef.value?.querySelectorAll('[data-event]') ?? []) observer.observe(el)
}

watch([listed, status], () => nextTick(observePasses))
// a still map needs a new picture: other flags, or a title that has been shown or hidden
watch([listed, activeId], invalidate, { flush: 'post' })

onMounted(async () => {
  subscription.value = calendarSubscription()
  observePasses()
  window.addEventListener('resize', observePasses, { passive: true })
  // Shared links and calendar entries outlive the event. The browser has jumped to the place the
  // pass had when the page was built; now that the real date is known it moves to the «Rückblick».
  const id = window.location.hash.slice(1)
  const jumped = document.getElementById(id)?.getBoundingClientRect().top ?? 0
  await nextTick()
  if (Math.abs(jumped) < window.innerHeight && past.value.some((e) => `anlass-${e.id}` === id)) {
    document.getElementById(id).scrollIntoView({ behavior: 'instant' })
  }
})
onBeforeUnmount(() => {
  observer?.disconnect()
  window.removeEventListener('resize', observePasses)
  document.removeEventListener('pointerdown', onPointerOutside)
})
</script>

<template>
  <section id="agenda" class="section agenda" aria-labelledby="events-title">
    <div class="container agenda__head">
      <h2 id="events-title" v-reveal:title class="section-title">Agenda {{ agendaYear }}</h2>
      <p class="section-intro">
        Unser Skigebiet hat keinen Lift, aber {{ pistes }}: jeder Anlass eine Abfahrt, mit
        Schwierigkeitsgrad.
        <template v-if="split.upcoming.length">
          Die Daten stammen von der GV, Details folgen jeweils zeitnah.
        </template>
      </p>

      <div class="agenda__tools">
        <div class="agenda__filters" role="group" aria-label="Anlässe filtern">
          <button
            v-for="item in FILTERS"
            :key="item.id"
            type="button"
            class="agenda__filter"
            :aria-pressed="filter === item.id ? 'true' : 'false'"
            @click="applyFilter(item.id)"
          >
            {{ item.label }} ({{ count(item.id) }})
          </button>
        </div>
        <p class="visually-hidden" role="status">{{ announced }}</p>

        <details
          v-if="split.upcoming.length"
          ref="calendarRef"
          class="agenda__calendar"
          @toggle="onCalendarToggle"
          @focusout="onCalendarFocusout"
          @keydown.esc="closeCalendar"
        >
          <summary class="btn btn--ghost-dark btn--sm">
            <AppIcon name="calendar" /> Agenda abonnieren
          </summary>
          <div class="agenda__menu">
            <p>Neue Daten erscheinen danach von selbst in deinem Kalender.</p>
            <a v-if="subscription" :href="subscription.webcal" @click="closeCalendar"
              >Apple, Outlook und andere</a
            >
            <a
              v-if="subscription"
              :href="subscription.google"
              target="_blank"
              rel="noopener"
              @click="closeCalendar"
              >Google Kalender<span class="visually-hidden"> (öffnet in neuem Tab)</span></a
            >
            <button type="button" @click="downloadAll">Nur einmal als Datei (.ics)</button>
          </div>
        </details>
      </div>
    </div>

    <p v-if="!split.upcoming.length" class="container agenda__empty">
      Alles gefahren – die neuen Daten gibt’s nach der nächsten GV. Bis dahin halten wir dich auf
      <a :href="instagramUrl" target="_blank" rel="noopener"
        >Instagram<span class="visually-hidden"> (öffnet in neuem Tab)</span></a
      >
      auf dem Laufenden.
    </p>
    <p v-else-if="!listed.length" class="container agenda__empty">{{ nothing }}</p>

    <!-- v-show: the mountain belongs to this one canvas and would not find a new one -->
    <div v-show="listed.length" class="agenda__stage" :class="`is-${status}`">
      <div class="agenda__map">
        <canvas ref="canvasRef" class="agenda__canvas" aria-hidden="true" />
        <div ref="markersRef" class="agenda__markers">
          <span class="agenda__label is-away" data-label="lift" aria-hidden="true">
            <span class="agenda__sign">Halber Skilift: Endstation</span>
          </span>
          <span class="agenda__label is-away" data-label="village" aria-hidden="true">
            <span class="agenda__sign agenda__sign--village">Chestehouz 450 m</span>
          </span>
          <a
            v-for="marker in markers"
            :key="marker.id"
            class="agenda__marker is-away"
            :class="[`is-${marker.piste}`, { 'is-active': marker.id === activeId }]"
            :data-marker="marker.id"
            :href="`#anlass-${marker.id}`"
            tabindex="-1"
            aria-hidden="true"
          >
            <span class="agenda__flag">
              <strong>{{ marker.when }}</strong>
              <span class="agenda__flag-title">{{ marker.title }}</span>
            </span>
          </a>
        </div>
        <div class="agenda__console">
          <MotionToggle v-if="status === 'ready' && !calm" class="agenda__motion" />
          <ul class="agenda__legend" role="list" aria-label="Pisten-Legende">
            <li v-for="(info, key) in PISTES" :key="key"><PisteBadge :piste="key" /></li>
          </ul>
        </div>
      </div>

      <ol ref="listRef" class="agenda__passes" role="list">
        <li
          v-for="event in listed"
          :id="`anlass-${event.id}`"
          :key="event.id"
          class="agenda__item"
          :class="{ 'is-active': event.id === activeId, 'is-featured': event.featured }"
          :data-event="event.id"
        >
          <EventPass :event="event" :now="now" :is-next="event.id === nextId">
            <template v-if="event.featured" #media>
              <div class="agenda__photo">
                <ResponsiveImage
                  :image="featuredImage"
                  alt="Skiclub-Mitglieder auf einem sonnigen Grat mit Bergpanorama"
                  sizes="(min-width: 560px) 480px, 100vw"
                />
                <span class="agenda__premiere hand">Premiere!</span>
              </div>
            </template>
          </EventPass>
        </li>
      </ol>
    </div>

    <div v-if="past.length" class="container agenda__past">
      <h3 class="agenda__subhead">Rückblick</h3>
      <ul class="agenda__past-grid" role="list">
        <li v-for="event in past" :id="`anlass-${event.id}`" :key="event.id">
          <EventPass :event="event" :now="now" :heading-level="4" />
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.agenda {
  padding-bottom: 0; /* the snow in front of the mountain runs to the edge */
  background: linear-gradient(var(--c-snow), var(--c-ice) 24rem);
}

.agenda__head {
  display: grid;
  gap: 1.4rem;
}

.agenda__tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem 1.75rem;
  margin-top: 0.5rem;
}

/* Filter as one switch, like the direction selector on a lift console */
.agenda__filters {
  display: flex;
  flex-wrap: wrap;
  border-radius: var(--radius-sign);
  background: var(--c-paper);
  box-shadow: inset 0 0 0 2px var(--c-ink);
}

.agenda__filter {
  min-height: 44px;
  padding: 0.5rem 1rem;
  border: 0;
  border-radius: var(--radius-sign);
  background: none;
  font-size: 0.95rem;
  font-weight: 700;
  white-space: nowrap;
}

@media (max-width: 389px) {
  .agenda__filter {
    padding-inline: 0.7rem;
    font-size: 0.88rem;
  }
}

.agenda__filter[aria-pressed='true'] {
  background: var(--c-ink);
  color: #fff;
}

.agenda__calendar {
  position: relative;
}

.agenda__calendar summary {
  cursor: pointer;
  list-style: none;
}

.agenda__calendar summary::-webkit-details-marker {
  display: none;
}

.agenda__menu {
  position: absolute;
  z-index: 6;
  top: calc(100% + 0.5rem);
  left: 0;
  display: grid;
  width: min(21rem, calc(100vw - 2 * var(--gutter)));
  padding: 0.9rem 0.6rem 0.6rem;
  border-radius: var(--radius-sign);
  background: var(--c-paper);
  box-shadow: var(--shadow-2);
}

.agenda__menu p {
  padding: 0 0.6rem 0.5rem;
  font-size: 0.92rem;
  line-height: 1.4;
  color: var(--c-muted);
}

.agenda__menu a,
.agenda__menu button {
  display: flex;
  align-items: center;
  min-height: 44px;
  padding: 0.4rem 0.6rem;
  border: 0;
  border-radius: 3px;
  background: none;
  font-weight: 700;
  text-align: left;
  text-decoration: none;
}

.agenda__menu a:hover,
.agenda__menu button:hover {
  background: var(--c-ice);
}

.agenda__empty {
  margin-block: 2.5rem 3rem;
  font-size: 1.25rem;
  font-weight: 600;
}

/* --- stage: map left, passes right --- */

.agenda__stage {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 29rem;
  padding-right: max(var(--gutter), (100vw - var(--container)) / 2);
}

.agenda__map {
  position: sticky;
  top: var(--header-h);
  grid-area: 1 / 1 / 2 / 3;
  height: calc(100vh - var(--header-h));
  height: calc(100svh - var(--header-h));
  /* full-bleed behind the passes */
  margin-right: calc(-1 * max(var(--gutter), (100vw - var(--container)) / 2));
}

.agenda__canvas {
  width: 100%;
  height: 100%;
  opacity: 0;
  transition: opacity 1s ease;
}

.is-ready .agenda__canvas {
  opacity: 1;
}

.agenda__markers {
  position: absolute;
  inset: 0;
  overflow: hidden;
  isolation: isolate;
  opacity: 0;
  transition: opacity 0.6s ease 1.4s;
}

.is-ready .agenda__markers {
  opacity: 1;
}

.agenda__marker,
.agenda__label {
  position: absolute;
  top: 0;
  left: 0;
  z-index: var(--z, 1);
  width: 0;
  height: 0;
  transition: opacity 0.3s;
}

.agenda__marker.is-away,
.agenda__label.is-away {
  opacity: 0;
  pointer-events: none;
}

/* a flag planted next to the run */
.agenda__flag {
  --flag: var(--c-blue);
  --flag-ink: #fff;
  position: absolute;
  left: calc(-1.5px - var(--slide, 0px));
  bottom: var(--pole, 26px);
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.32rem 0.65rem 0.35rem;
  border-radius: 0 3px 3px 0;
  background: var(--flag);
  color: var(--flag-ink);
  font-size: 0.88rem;
  line-height: 1.1;
  white-space: nowrap;
  box-shadow: 0 4px 12px -4px rgb(11 24 56 / 0.6);
  transform-origin: var(--slide, 0px) 100%;
  transition:
    transform 0.35s var(--ease-spring),
    bottom 0.35s var(--ease-out);
}

.agenda__flag::before {
  content: '';
  position: absolute;
  top: 100%;
  left: var(--slide, 0px);
  width: 3px;
  height: var(--pole, 26px);
  background: var(--c-ink);
}

.agenda__flag strong {
  font-stretch: 112%;
  font-weight: 850;
}

.is-red .agenda__flag {
  --flag: var(--c-red);
}

.is-black .agenda__flag {
  --flag: var(--c-black);
}

.is-yellow .agenda__flag {
  --flag: var(--c-yellow);
  --flag-ink: var(--c-ink);
}

/* finger-sized, but only upwards and downwards: the neighbours stand close */
.agenda__flag::after {
  content: '';
  position: absolute;
  inset: -9px 0;
}

.agenda__marker {
  text-decoration: none;
}

.agenda__marker:hover {
  z-index: 9999;
}

.agenda__marker:hover .agenda__flag,
.agenda__marker.is-active .agenda__flag {
  transform: scale(1.18); /* FLAG_SCALE */
}

.agenda__sign {
  position: absolute;
  bottom: 0.35rem;
  left: calc(-1 * var(--slide, 0px));
  padding: 0.25rem 0.5rem;
  border-radius: 2px;
  background: #fff;
  color: var(--c-ink);
  font-size: 0.8rem;
  font-weight: 700;
  line-height: 1.1;
  white-space: nowrap;
  box-shadow:
    inset 0 0 0 2px var(--c-ink),
    0 4px 10px -4px rgb(11 24 56 / 0.5);
}

.agenda__sign--village {
  bottom: auto;
  top: 0;
  left: 0;
  background: var(--c-ink);
  color: #fff;
  transform: translateX(-50%);
}

.agenda__console {
  position: absolute;
  left: max(var(--gutter), (100vw - var(--container)) / 2);
  bottom: 1.75rem;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  /* ends in front of the passes */
  max-width: calc(100% - 29rem - 2 * var(--gutter) - 1.5rem);
}

.agenda__motion {
  position: relative;
  flex: none;
  margin-left: -4px;
}

.agenda__motion :deep(.motion__label) {
  right: auto;
  bottom: 100%;
  left: 4px;
}

.agenda__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 1.25rem;
  padding: 0.6rem 0.9rem;
  border-radius: var(--radius-sign);
  background: rgb(255 255 255 / 0.9);
}

.agenda__passes {
  position: relative;
  z-index: 3;
  grid-area: 1 / 2;
  display: grid;
  gap: 16vh;
  margin: 0;
  /* the map shows the whole mountain first, before the first pass arrives */
  padding: 46vh 0 20vh;
}

.agenda__item {
  scroll-margin-top: 18vh;
}

.agenda__photo {
  position: relative;
  height: 15rem;
  margin: -1.6rem calc(-1 * var(--pass-right)) 0.5rem calc(-1 * var(--pass-left));
}

.agenda__premiere {
  position: absolute;
  left: 1.1rem;
  bottom: -0.9rem;
  padding: 0.25rem 0.9rem 0.4rem;
  background: var(--c-red);
  color: #fff;
  font-size: 1.9rem;
  transform: rotate(-4deg);
}

.agenda__past {
  padding-block: 4rem var(--section-pad);
}

.agenda__subhead {
  margin-bottom: 1.75rem;
  font-size: clamp(1.8rem, 4vw, 3rem);
  font-stretch: 125%;
  font-weight: 900;
  letter-spacing: -0.035em;
}

.agenda__past-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 23rem), 1fr));
  gap: 2rem;
  align-items: start;
}

.agenda__past-grid li {
  scroll-margin-top: 1rem;
}

/* No WebGL: nothing to fly over, so the passes form a plain grid */
.agenda__stage.is-failed {
  display: block;
  max-width: calc(var(--container) + 2 * var(--gutter));
  padding-inline: var(--gutter);
}

.is-failed .agenda__map {
  position: static;
  height: auto;
  margin: 2rem 0;
}

.is-failed .agenda__canvas,
.is-failed .agenda__markers {
  display: none;
}

.is-failed .agenda__console {
  position: static;
  max-width: none;
}

.is-failed .agenda__passes {
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 24rem), 1fr));
  gap: 2rem;
  align-items: start;
  padding: 0 0 2rem;
}

/* --- stacked: the map stays on top, the passes slide up below it --- */

@media (max-width: 1023px) {
  .agenda__stage {
    --map-end: 46svh;
    display: block;
    padding: 0;
  }

  .agenda__map {
    z-index: 2;
    height: calc(var(--map-end) - var(--header-h));
    margin: 1rem 0 0;
    /* passes slide under the map's lower edge, like into a reader */
    border-bottom: 5px solid var(--c-ink);
    background: var(--c-ice);
    box-shadow: 0 14px 26px -14px rgb(11 24 56 / 0.5);
  }

  .is-failed .agenda__map {
    display: none;
  }

  .agenda__console {
    left: 0.4rem;
    bottom: 0.2rem;
    max-width: none;
  }

  .agenda__motion {
    margin: 0;
  }

  .agenda__legend {
    display: none;
  }

  .agenda__passes {
    z-index: 1;
    gap: 2rem;
    width: min(100%, 34rem);
    margin-inline: auto;
    padding: 2rem var(--gutter) 5rem;
  }

  /* html already keeps the header and 0.5rem free (scroll-padding) */
  .agenda__item {
    scroll-margin-top: calc(var(--map-end) - var(--header-h) + 0.5rem);
  }

  .agenda__flag-title {
    display: none;
  }

  .is-active .agenda__flag-title {
    display: inline;
  }

  .agenda__sign {
    font-size: 0.75rem;
  }
}

/* The menu spans the page instead of hanging off a button somewhere in the row */
@media (max-width: 767px) {
  .agenda__photo {
    height: 9rem;
  }

  .agenda__tools {
    position: relative;
  }

  .agenda__calendar {
    position: static;
  }
}

@media (min-width: 600px) and (max-width: 767px) {
  .agenda__menu {
    right: 0;
    left: auto;
  }
}

/* Landscape phones: too low for a map and a pass at the same time */
@media (max-width: 1023px) and (orientation: landscape) and (max-height: 540px) {
  .agenda__map {
    position: relative;
    top: 0;
    height: 90svh;
  }

  .agenda__item {
    scroll-margin-top: 0.5rem;
  }
}

@media (min-width: 640px) and (max-width: 1023px) and (orientation: landscape) and (max-height: 540px) {
  .agenda__passes {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 2rem 1.5rem;
    align-items: start;
    width: auto;
  }

  /* twice as tall as the others: two of them fit next to it */
  .agenda__item.is-featured {
    grid-row: span 2;
  }
}

@media (forced-colors: active) {
  .agenda__filter {
    border: 1px solid ButtonText;
  }

  .agenda__filter[aria-pressed='true'] {
    forced-color-adjust: none;
    background: Highlight;
    color: HighlightText;
  }
}

/* On paper the flight is an empty page */
@media print {
  .agenda__stage {
    display: block;
  }

  .agenda__map {
    display: none;
  }

  .agenda__passes {
    gap: 2rem;
    padding: 2rem 0;
  }
}
</style>
