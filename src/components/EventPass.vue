<script setup>
// An event as a day pass: big date on the piste colour, perforation, details, barcode.
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'
import PisteBadge from './PisteBadge.vue'
import { useToast } from '@/composables/useUi.js'
import { contactLink } from '@/data/club.js'
import { barcode } from '@/utils/barcode.js'
import { countdownLabel, dateParts, daysUntil } from '@/utils/date.js'
import { downloadCalendar } from '@/utils/ics.js'
import { lit } from '@/utils/led.js'

const props = defineProps({
  event: { type: Object, required: true },
  now: { type: Date, required: true },
  isNext: { type: Boolean, default: false },
  /** Passes grouped under a subheading («Rückblick») use h4. */
  headingLevel: { type: Number, default: 3 },
})

const { show } = useToast()

const parts = computed(() => (props.event.date ? dateParts(props.event.date) : null))
const days = computed(() => (props.event.date ? daysUntil(props.event.date, props.now) : null))
const isPast = computed(() => days.value !== null && days.value < 0)
const contact = contactLink(`Interesse: ${props.event.title}`)
const code = computed(() => barcode(props.event.id))
const passNo = computed(() =>
  props.event.date ? `SCK ${props.event.date.replace(/-/g, '')}` : 'SCK TBA',
)

function addToCalendar() {
  if (downloadCalendar([props.event], `skiclub-kestenholz-${props.event.id}.ics`)) {
    show('Kalenderdatei heruntergeladen – einfach öffnen und eintragen.', { icon: '📅' })
  }
}

async function share() {
  const { event } = props
  // Without the query string: no ?heute= demo date or tracking parameters in shared links.
  const url = `${window.location.origin}${window.location.pathname}#anlass-${event.id}`
  const text = `${event.title} am ${parts.value.long} – ${event.location}. Mit dem Skiclub Kestenholz!`
  try {
    if (navigator.share) {
      await navigator.share({ title: event.title, text, url })
      return
    }
    await navigator.clipboard.writeText(`${text} ${url}`)
    show('Link kopiert – ab in den Gruppenchat damit!', { icon: '🔗' })
  } catch (error) {
    if (error?.name !== 'AbortError') show('Teilen hat nicht geklappt. Sorry!', { icon: '🙈' })
  }
}
</script>

<template>
  <article
    class="pass"
    :class="[`pass--${event.piste}`, { 'is-past': isPast, 'is-pending': !event.date }]"
    :aria-label="`${event.title}, ${parts ? parts.long : event.when}`"
  >
    <header class="pass__head">
      <span class="pass__hole" aria-hidden="true" />
      <p class="pass__kind">
        {{ event.public ? 'Öffentlich – für alle' : 'Nur für Mitglieder' }}
      </p>
      <p v-if="parts" class="pass__date">
        <span class="visually-hidden">{{ parts.long }}</span>
        <span class="pass__weekday" aria-hidden="true">{{ parts.weekday }}</span>
        <span class="pass__day" aria-hidden="true">{{ parts.day }}</span>
        <span class="pass__month" aria-hidden="true">{{ parts.month }}<br />{{ parts.year }}</span>
      </p>
      <p v-else class="pass__when">{{ event.when }}</p>
      <p v-if="isNext" class="pass__next hand">Als Nächstes!</p>
    </header>

    <div class="pass__body">
      <slot name="media" />

      <component :is="`h${headingLevel}`" class="pass__title">
        {{ event.title }}
        <span v-if="event.dayNote" class="pass__daynote">{{ event.dayNote }}</span>
      </component>

      <div class="pass__meta">
        <p class="pass__place"><AppIcon name="pin" /> {{ event.location }}</p>
        <PisteBadge :piste="event.piste" />
      </div>

      <p class="pass__desc">{{ event.description }}</p>
      <p class="pass__note hand">{{ event.pisteNote }}</p>

      <dl v-if="event.facts && !isPast" class="pass__facts">
        <div v-for="[term, value] in event.facts" :key="term">
          <dt>{{ term }}</dt>
          <dd>{{ value }}</dd>
        </div>
      </dl>

      <div v-if="event.date && !isPast" class="pass__foot">
        <p class="pass__countdown led led-board">
          <span class="visually-hidden">{{ countdownLabel(days) }}</span>
          <span aria-hidden="true">{{ lit(countdownLabel(days)) }}</span>
        </p>
        <a
          v-if="event.featured && contact.kind !== 'agenda'"
          class="btn btn--red btn--sm btn--arrow"
          :href="contact.href"
          v-bind="contact.attrs"
          >Interesse? Schreib uns<span v-if="contact.kind === 'instagram'" class="visually-hidden">
            (öffnet in neuem Tab)</span
          ></a
        >
        <div class="pass__actions">
          <button type="button" class="btn btn--sm" @click="addToCalendar">
            <AppIcon name="calendar-plus" /> In Kalender
            <span class="visually-hidden">: {{ event.title }}</span>
          </button>
          <button
            v-if="event.public"
            type="button"
            class="btn btn--ghost-dark btn--sm"
            @click="share"
          >
            <AppIcon name="share" /> Teilen
            <span class="visually-hidden">: {{ event.title }}</span>
          </button>
        </div>
      </div>
    </div>

    <div class="pass__code" aria-hidden="true">
      <svg :viewBox="`0 0 20 ${code.width}`" preserveAspectRatio="none">
        <rect
          v-for="(bar, i) in code.bars"
          :key="i"
          x="0"
          :y="bar.x"
          width="20"
          :height="bar.width"
        />
      </svg>
      <span>{{ passNo }}</span>
    </div>

    <span v-if="isPast" class="pass__stamp hand" aria-hidden="true">entwertet</span>
    <span v-if="isPast" class="visually-hidden">(vorbei)</span>
  </article>
</template>

<style scoped>
.pass {
  --pass: var(--c-blue);
  --pass-ink: #fff;
  /* left edge of the text, and the strip on the right that the barcode needs */
  --pass-left: 1.5rem;
  --pass-right: 4.25rem;
  position: relative;
  border-radius: var(--radius-card);
  background: var(--c-paper);
  box-shadow: var(--shadow-2);
}

.pass--red {
  --pass: var(--c-red);
}

.pass--black {
  --pass: var(--c-black);
}

.pass--yellow {
  --pass: var(--c-yellow);
  --pass-ink: var(--c-ink);
}

.pass__head {
  position: relative;
  padding: 1.75rem 1.5rem 1.2rem var(--pass-left);
  border-radius: var(--radius-card) var(--radius-card) 0 0;
  background: var(--pass);
  color: var(--pass-ink);
}

/* perforation between the two halves */
.pass__head::after {
  content: '';
  position: absolute;
  inset: auto 0 -5px;
  height: 10px;
  background: radial-gradient(circle at 50% 50%, var(--c-ice) 0 3.4px, transparent 3.9px) 0 0 / 14px
    10px;
}

/* where the lanyard goes through */
.pass__hole {
  position: absolute;
  top: 0.65rem;
  left: 50%;
  width: 3.2rem;
  height: 0.75rem;
  margin-left: -1.6rem;
  border-radius: 1rem;
  background: var(--c-ice);
  box-shadow: inset 0 2px 3px rgb(11 24 56 / 0.35);
}

.pass__kind {
  font-size: 0.92rem;
  font-weight: 700;
  line-height: 1.15;
}

.pass__date {
  display: flex;
  align-items: flex-end;
  gap: 0.6rem;
  margin-top: 0.65rem;
  font-stretch: 125%;
  font-weight: 900;
  line-height: 0.8;
  letter-spacing: -0.04em;
}

.pass__weekday {
  order: 3;
  margin-left: auto;
  font-size: 1.4rem;
  line-height: 1;
}

.pass__day {
  font-size: clamp(4.6rem, 9vw, 6.6rem);
}

.pass__month {
  padding-bottom: 0.1rem;
  font-size: 1.4rem;
  line-height: 1;
}

.pass__when {
  margin-top: 0.8rem;
  font-size: clamp(1.8rem, 3.4vw, 2.5rem);
  font-stretch: 125%;
  font-weight: 900;
  line-height: 0.95;
  letter-spacing: -0.035em;
}

.is-pending .pass__head {
  background: repeating-linear-gradient(
    -45deg,
    var(--pass) 0 16px,
    color-mix(in srgb, var(--pass) 86%, #000) 16px 32px
  );
}

.pass__next {
  position: absolute;
  top: -1rem;
  right: 1rem;
  padding: 0.35rem 0.8rem 0.4rem;
  background: var(--c-yellow);
  color: var(--c-ink);
  font-size: 1.35rem;
  transform: rotate(4deg);
}

.pass__body {
  display: grid;
  gap: 0.85rem;
  padding: 1.6rem var(--pass-right) 1.5rem var(--pass-left);
}

.pass__title {
  font-size: clamp(1.55rem, 2.5vw, 2.05rem);
  font-stretch: 125%;
  font-weight: 900;
  line-height: 1;
  letter-spacing: -0.035em;
}

.pass__daynote {
  display: block;
  margin-top: 0.35rem;
  font-size: 1rem;
  font-stretch: 100%;
  font-weight: 650;
  letter-spacing: 0;
  color: var(--c-muted);
}

.pass__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem 1.25rem;
}

.pass__place {
  display: flex;
  gap: 0.35rem;
  font-weight: 650;
  line-height: 1.3;
}

.pass__place .app-icon {
  color: var(--c-red);
}

.pass__desc {
  line-height: 1.5;
}

.pass__note {
  font-size: 1.3rem;
  color: var(--c-blue);
}

.pass--red .pass__note {
  color: var(--c-red-dark);
}

.pass--black .pass__note,
.pass--yellow .pass__note {
  color: var(--c-ink);
}

.pass__facts {
  display: grid;
  gap: 0.35rem;
  padding-top: 0.85rem;
  border-top: 2px solid var(--c-ink);
}

.pass__facts div {
  display: grid;
  grid-template-columns: 6.2rem minmax(0, 1fr);
  gap: 0.75rem;
  line-height: 1.35;
}

.pass__facts dt {
  color: var(--c-muted);
}

.pass__facts dd {
  font-weight: 650;
}

.pass__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.8rem 1rem;
  margin-top: 0.35rem;
}

.pass__countdown {
  padding: 0.6rem 0.8rem;
  font-size: 1.15rem;
}

.pass__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
}

.pass__code {
  position: absolute;
  top: 0;
  right: 1.1rem;
  bottom: 1.4rem;
  width: 2rem;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  gap: 0.5rem;
  pointer-events: none;
}

.pass__code svg {
  width: 100%;
  height: 7.5rem;
  fill: var(--c-ink);
}

.pass__code span {
  order: -1;
  font-size: 0.72rem;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  writing-mode: vertical-rl;
  color: var(--c-muted);
}

.is-past {
  filter: grayscale(1);
}

.is-past .pass__head {
  opacity: 0.6;
}

.pass__stamp {
  position: absolute;
  top: 0.4rem;
  right: 1.2rem;
  padding: 0.3rem 0.9rem 0.45rem;
  border: 4px solid var(--c-ink);
  background: rgb(255 255 255 / 0.85);
  font-size: 1.7rem;
  transform: rotate(-9deg);
}

/* Narrow phones: a smaller barcode, so that both buttons fit side by side */
@media (max-width: 389px) {
  .pass {
    --pass-left: 1.1rem;
    --pass-right: 3rem;
  }

  .pass__code {
    right: 0.8rem;
    width: 1.4rem;
  }
}

/* «Chestehouzer» is one long word */
@media (max-width: 340px) {
  .pass__title {
    font-size: 1.4rem;
  }
}
</style>
