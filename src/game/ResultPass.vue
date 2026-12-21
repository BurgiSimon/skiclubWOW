<script setup>
// The result as a day pass: same furniture as a real one (hole, stripes, barcode), other facts.
import { computed } from 'vue'
import BootIcon from '@/components/brand/BootIcon.vue'
import { formatPoints, formatTime } from './results.js'
import { barcode } from '@/utils/barcode.js'
import { dateParts } from '@/utils/date.js'
import { lit } from '@/utils/led.js'

const props = defineProps({
  /** { score, time, stats, record, rank: { title, note }, topSpeed, date } */
  result: { type: Object, required: true },
})

const code = computed(() => barcode(`${props.result.score}-${props.result.time}`, 46))
const board = computed(() => [
  [formatPoints(props.result.score), 'Punkte'],
  [formatTime(props.result.time), 'Zeit'],
])
const facts = computed(() => {
  const { stats, topSpeed } = props.result
  return [
    ['Dosen', stats.cans],
    ['Tore', stats.gates],
    ['Zwerge', `${stats.gnomes} von 7`],
    ['Längster Flug', `${stats.airMax.toFixed(1)} s`],
    ['Spitze', `${topSpeed} km/h`],
    ['Stürze', stats.crashes || 'keine'],
  ]
})
</script>

<template>
  <article class="day-pass">
    <span class="day-pass__hole" aria-hidden="true" />
    <header class="day-pass__head">
      <BootIcon class="day-pass__boot" />
      <p>
        <strong>Tageskarte Talabfahrt</strong>
        <span>Skiclub Kestenholz, {{ dateParts(result.date).numeric }}</span>
      </p>
    </header>

    <p v-if="result.record" class="day-pass__stamp">
      <span class="visually-hidden">Persönlicher </span>Rekord
    </p>
    <h3 class="day-pass__rank">{{ result.rank.title }}</h3>
    <p class="hand day-pass__note">{{ result.rank.note }}</p>

    <div class="day-pass__board led-board">
      <p v-for="[value, unit] in board" :key="unit">
        <span class="visually-hidden">{{ value }}</span>
        <span class="led" aria-hidden="true">{{ lit(value) }}</span> {{ unit }}
      </p>
    </div>
    <dl class="day-pass__facts">
      <div v-for="[label, value] in facts" :key="label">
        <dt>{{ label }}</dt>
        <dd>{{ value }}</dd>
      </div>
    </dl>

    <footer class="day-pass__foot">
      <svg :viewBox="`0 0 ${code.width} 10`" preserveAspectRatio="none" aria-hidden="true">
        <rect
          v-for="bar in code.bars"
          :key="bar.x"
          :x="bar.x"
          y="0"
          :width="bar.width"
          height="10"
        />
      </svg>
      <p>Rangliste: führen wir keine.</p>
    </footer>
  </article>
</template>

<style scoped>
.day-pass {
  position: relative;
  overflow: hidden;
  padding: 0 1.25rem 1rem;
  border-radius: var(--radius-card);
  background: #fff;
  color: var(--c-ink);
  box-shadow: var(--shadow-2);
  animation: card-in 0.7s var(--ease-out);
}

@keyframes card-in {
  from {
    transform: translateY(3rem) rotate(-3deg);
  }
}

.day-pass__hole {
  position: absolute;
  top: 0.7rem;
  left: 50%;
  width: 3rem;
  height: 0.6rem;
  margin-left: -1.5rem;
  border-radius: 1rem;
  background: var(--c-night);
  box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.6);
}

.day-pass__head {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin: 0 -1.25rem;
  padding: 1.8rem 1.25rem 0.8rem;
  background: var(--c-red);
  color: #fff;
  line-height: 1.25;
}

.day-pass__head strong {
  display: block;
  font-size: 1.1rem;
  font-stretch: 118%;
  font-weight: 850;
}

.day-pass__head span {
  font-size: 0.92rem;
}

.day-pass__boot {
  width: 2.4rem;
  height: 2.4rem;
}

.day-pass__rank {
  margin-top: 1rem;
  font-size: clamp(1.6rem, 7.2vw, 2.15rem);
  font-stretch: 118%;
  font-weight: 900;
  letter-spacing: -0.03em;
  line-height: 0.98;
}

.day-pass__note {
  margin-top: 0.45rem;
  color: var(--c-blue);
  font-size: 1.3rem;
}

.day-pass__board {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  margin-top: 0.9rem;
  padding: 0.6rem 0.9rem;
  color: #b9c2d3;
  font-size: 0.82rem;
}

.day-pass__board .led {
  display: block;
  font-size: 1.9rem;
}

.day-pass__stamp {
  float: right;
  margin: 1.35rem -0.35rem 0 0.75rem;
  padding: 0.15em 0.5em;
  border: 3px solid currentColor;
  border-radius: 4px;
  color: var(--c-red);
  font-size: 1.15rem;
  font-stretch: 110%;
  font-weight: 900;
  line-height: 1.2;
  transform: rotate(9deg);
  animation: stamp 0.35s 0.65s cubic-bezier(0.3, 0, 0.2, 1.4) backwards;
}

@keyframes stamp {
  from {
    opacity: 0;
    transform: rotate(-6deg) scale(2.6);
  }
}

.day-pass__facts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 1.5rem;
  margin-top: 0.7rem;
  font-size: 0.97rem;
}

.day-pass__facts div {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.28rem 0;
  border-bottom: 1px solid var(--c-line);
}

.day-pass__facts dt {
  color: var(--c-muted);
}

.day-pass__facts dd {
  font-weight: 750;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.day-pass__foot {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-top: 0.85rem;
  color: var(--c-muted);
  font-size: 0.85rem;
  line-height: 1.3;
}

.day-pass__foot svg {
  flex: 1;
  width: 0; /* otherwise the viewBox decides how wide the card is */
  min-width: 0;
  height: 1.7rem;
  fill: var(--c-ink);
}

/* Phones held sideways: the whole card without scrolling */
@media (max-height: 560px) and (min-width: 640px) {
  .day-pass__head {
    padding-block: 1.55rem 0.5rem;
  }

  .day-pass__rank {
    margin-top: 0.75rem;
    font-size: 1.6rem;
  }

  .day-pass__stamp {
    margin-top: 0.75rem;
  }

  .day-pass__board {
    margin-top: 0.6rem;
    padding-block: 0.4rem;
  }

  .day-pass__facts {
    grid-template-columns: repeat(3, auto);
  }

  .day-pass__foot {
    display: none;
  }
}

@media (max-width: 380px) {
  .day-pass__facts {
    column-gap: 0.9rem;
    font-size: 0.88rem;
  }
}
</style>
