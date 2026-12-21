<script setup>
// The club's history as slalom gates. On wide screens it is a slot of ChairLift.vue and uses the
// slope below the lift: one gate per entry, planted in the snow, higher up every year. On phones
// the gates stand along a ski track that runs down the page.
import { computed } from 'vue'
import { useNow } from '@/composables/useNow.js'
import { chronicle } from '@/data/club.js'
import { daysUntil } from '@/utils/date.js'

const now = useNow()

/** Not skied yet. Without an exact date the year decides: «2027» or «Jan. 2026». */
const isAhead = ({ date, year }) =>
  date
    ? daysUntil(date, now.value) >= 0
    : Number(year.match(/\d{4}/)?.[0]) > now.value.getFullYear()

const gates = computed(() => chronicle.map((entry) => ({ ...entry, ahead: isAhead(entry) })))
</script>

<template>
  <div class="chronicle" :style="{ '--count': gates.length }">
    <h3 class="chronicle__title">Chronik</h3>
    <ol class="chronicle__list" role="list">
      <li
        v-for="(gate, index) in gates"
        :key="gate.year + gate.text"
        v-reveal="index * 110"
        class="entry"
        :class="{ 'is-ahead': gate.ahead }"
        :style="{ '--i': index }"
      >
        <svg
          class="entry__track"
          viewBox="0 0 60 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M22 0C22 26 46 22 46 50S22 74 22 100" />
          <path d="M30 0C30 26 54 22 54 50S30 74 30 100" />
        </svg>
        <span class="gate">
          <span class="gate__cloth">{{ gate.year }}</span>
        </span>
        <span class="entry__text">{{ gate.text }}</span>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.chronicle {
  position: relative;
  z-index: 5;
}

.chronicle__title {
  font-size: clamp(2rem, 4.7vw, 4.3rem);
  font-stretch: 125%;
  font-weight: 900;
  line-height: 1;
  letter-spacing: -0.03em;
}

.chronicle__list {
  margin: 0;
}

.entry__text {
  display: block;
  font-size: 1.1rem;
  font-weight: 550;
  line-height: 1.4;
}

/* A giant-slalom gate: two poles with a cloth between them, following the slope */
.gate {
  --gate: var(--c-red);
  position: relative;
  display: inline-block;
}

.entry:nth-child(even) .gate {
  --gate: var(--c-blue);
}

.gate::before,
.gate::after {
  content: '';
  position: absolute;
  top: -0.5rem;
  bottom: 0;
  width: 8px;
  border: 2px solid var(--c-ink);
  border-radius: 4px 4px 0 0;
  background: var(--gate);
}

.gate::before {
  left: -4px;
}

.gate::after {
  right: -4px;
}

.gate__cloth {
  display: block;
  min-width: 6.2rem;
  padding: 0.5rem 0.9rem 0.55rem;
  border: 3px solid var(--c-ink);
  background: var(--gate);
  color: #fff;
  font-size: 1.2rem;
  font-stretch: 112%;
  font-weight: 900;
  line-height: 1.15;
  letter-spacing: -0.01em;
  text-align: center;
  white-space: nowrap;
}

/* still ahead of us: yellow like a Skiroute, not groomed yet */
.entry.is-ahead .gate {
  --gate: var(--c-yellow);
}

.entry.is-ahead .gate__cloth {
  color: var(--c-ink);
}

@media (min-width: 1000px) {
  .chronicle {
    --gap: clamp(1.25rem, 2vw, 2rem);
    --columns: var(--count);
    --column: calc((100vw - 2 * var(--inset)) / var(--columns));
    --start: 0px; /* where the first gate stands */
    padding: 0 var(--inset) clamp(3rem, 4.5vw, 4rem);
  }

  /* the slope climbs to the right, so the room is below its upper end */
  .chronicle__title {
    position: absolute;
    right: var(--inset);
    bottom: 0;
  }

  .chronicle__list {
    display: grid;
    grid-template-columns: repeat(var(--count), var(--column));
    align-items: start;
    /* the snow at the left edge of the first column */
    margin: calc(-52 * var(--u) - (var(--inset) + var(--start)) * var(--climb)) 0 0 var(--start);
  }

  .entry {
    position: relative;
    margin-top: calc(var(--i) * var(--column) * var(--climb) * -1);
    padding: 1.5rem var(--gap) 0 0;
  }

  .entry__track {
    display: none;
  }

  .gate {
    position: absolute;
    bottom: 100%;
    left: 0.25rem;
    padding-bottom: 2.4rem;
    transform: skewY(-4.69deg); /* atan(--climb) */
    transform-origin: 0 100%;
  }
}

/* Room for the title in front of the first gate, at the foot of the valley station */
@media (min-width: 1200px) {
  .chronicle {
    --columns: calc(var(--count) + 1);
    --start: var(--column);
    padding-bottom: 0;
  }

  .chronicle__title {
    top: 1.6rem;
    right: auto;
    bottom: auto;
    left: var(--inset);
    /* the word is 4.7em wide and has to fit its column */
    font-size: min(2.35rem, calc((var(--column) - var(--gap)) / 4.7));
  }
}

@media (max-width: 999px) {
  .chronicle {
    padding: 2.5rem var(--gutter) 0;
  }

  .entry {
    position: relative;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 1.1rem;
    padding: 1rem 0 1rem 4.4rem;
  }

  .gate {
    padding-bottom: 0.7rem;
  }

  /* «Jan. 2026» on two lines: all gates equally wide, all texts in one column */
  .gate__cloth {
    width: 6.2rem;
    white-space: normal;
  }

  .entry__track {
    position: absolute;
    top: 0;
    left: 0;
    width: 60px;
    height: 100%;
  }

  .entry__track path {
    fill: none;
    stroke: var(--c-glacier);
    stroke-width: 3;
    vector-effect: non-scaling-stroke;
  }
}

/* no room next to the gate for the long words */
@media (max-width: 340px) {
  .entry {
    grid-template-columns: minmax(0, 1fr);
    justify-items: start;
    gap: 0.6rem;
  }
}
</style>
