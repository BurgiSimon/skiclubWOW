<script setup>
// Altimeter on the right edge of wide screens: the boot skis down past the sections.
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import BootIcon from './brand/BootIcon.vue'
import { useDescent } from '@/composables/useDescent.js'
import { navLinks } from '@/data/club.js'

const { progress, styleProgress } = useDescent()
const stops = ref([])
const passed = computed(
  () => stops.value.filter((stop) => progress.value >= stop.at - 0.004).length,
)
let resizeObserver = null

function measure() {
  const max = document.documentElement.scrollHeight - window.innerHeight
  if (max <= 0) return
  stops.value = navLinks
    .map((link) => {
      const el = document.getElementById(link.id)
      if (!el) return null
      const top = el.getBoundingClientRect().top + window.scrollY
      return { ...link, at: Math.min(1, Math.max(0, top / max)) }
    })
    .filter(Boolean)
}

onMounted(async () => {
  await nextTick()
  measure()
  // sections grow while photos, the game or a filter change the page
  resizeObserver = new ResizeObserver(measure)
  resizeObserver.observe(document.body)
})
onBeforeUnmount(() => resizeObserver?.disconnect())
</script>

<template>
  <!-- A picture of the page for the eye; the header nav offers the same links -->
  <div class="rail" aria-hidden="true">
    <div class="rail__line" />
    <a
      v-for="(stop, index) in stops"
      :key="stop.id"
      class="rail__stop"
      :class="{ 'is-passed': index < passed }"
      :href="`#${stop.id}`"
      tabindex="-1"
      :style="{ '--at': stop.at }"
    >
      <span class="rail__label">{{ stop.label }}</span>
    </a>
    <div class="rail__skier" :style="{ '--at': styleProgress }">
      <BootIcon class="rail__boot" />
    </div>
  </div>
</template>

<style scoped>
.rail {
  position: fixed;
  top: calc(var(--header-h) + 2.5rem);
  right: 1.35rem;
  bottom: 2.5rem;
  z-index: 30;
  width: 1.5rem;
  pointer-events: none;
}

.rail__line {
  position: absolute;
  inset: 0 auto 0 50%;
  width: 3px;
  margin-left: -1.5px;
  border-radius: 3px;
  background: rgb(120 150 190 / 0.55);
}

.rail__stop {
  position: absolute;
  top: calc(var(--at) * 100%);
  left: 50%;
  width: 24px;
  height: 24px;
  margin: -12px 0 0 -12px;
  pointer-events: auto;
}

.rail__stop::before {
  content: '';
  position: absolute;
  inset: 6px;
  border: 3px solid #7c98bd;
  border-radius: 50%;
  background: #fff;
  transition:
    background-color 0.3s,
    border-color 0.3s;
}

.rail__stop.is-passed::before {
  border-color: var(--c-red);
  background: var(--c-red);
  box-shadow: 0 0 0 2px #fff; /* on the red section too */
}

.rail__label {
  position: absolute;
  right: 100%;
  top: 50%;
  padding: 0.25rem 0.6rem;
  border-radius: var(--radius-sign);
  background: var(--c-ink);
  color: #fff;
  font-size: 0.8rem;
  font-weight: 700;
  white-space: nowrap;
  opacity: 0;
  transform: translate(6px, -50%);
  transition:
    opacity 0.2s,
    transform 0.2s;
  pointer-events: none;
}

.rail__stop:hover .rail__label {
  opacity: 1;
  transform: translate(0, -50%);
}

/* As high as the rail, so that it moves in percent */
.rail__skier {
  position: absolute;
  inset: 0 auto 0 50%;
  transform: translateY(calc(var(--at) * 100%));
}

@supports (animation-timeline: scroll()) {
  .rail__skier {
    animation: descent-rail linear both;
    animation-timeline: scroll(root);
  }
}

@keyframes descent-rail {
  from {
    transform: none;
  }

  to {
    transform: translateY(100%);
  }
}

.rail__boot {
  position: absolute;
  left: -15px;
  top: -15px;
  width: 30px;
  height: 30px;
  padding: 4px;
  border-radius: 50%;
  background: var(--c-red);
  color: #fff;
  box-shadow:
    0 0 0 2px #fff,
    0 4px 14px rgb(11 24 56 / 0.45);
}

@media (max-width: 1379px), (max-height: 560px) {
  .rail {
    display: none;
  }
}
</style>
