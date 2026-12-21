<script setup>
// Counts up to `to` once visible. Screen readers always get the final value, and so does the
// prerendered page: it only drops back to `from` if the number is still off-screen at the start.
// Inside a v-reveal element it waits for that element to reveal (plus `delay` ms),
// so the count is not over before the card has faded in.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useReducedMotion } from '@/composables/useReducedMotion.js'
import { lit } from '@/utils/led.js'

const props = defineProps({
  to: { type: Number, required: true },
  from: { type: Number, default: 0 },
  duration: { type: Number, default: 1400 },
  /** Start delay in ms after the element (or its v-reveal parent) comes into view */
  delay: { type: Number, default: 0 },
  /** For LED boards, see utils/led.js */
  led: { type: Boolean, default: false },
})

const el = ref(null)
const value = ref(props.to)
const shown = computed(() => (props.led ? lit(value.value) : value.value))
const reducedMotion = useReducedMotion()
let observer = null
let frame = 0
let timer = 0

function run() {
  const start = performance.now()
  const step = (now) => {
    const t = Math.min(1, (now - start) / props.duration)
    const eased = 1 - Math.pow(1 - t, 4)
    value.value = Math.round(props.from + (props.to - props.from) * eased)
    if (t < 1) frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
}

function stop() {
  observer?.disconnect()
  clearTimeout(timer)
  cancelAnimationFrame(frame)
}

/** Show the final value right away */
function finish() {
  stop()
  value.value = props.to
}

onMounted(async () => {
  if (reducedMotion.value || !('IntersectionObserver' in window)) return
  // v-reveal on a parent is mounted after this child, so wait a tick for data-reveal
  await nextTick()
  if (!el.value) return
  const target = el.value.closest('[data-reveal]') ?? el.value
  const { top, bottom } = target.getBoundingClientRect()
  if (top < window.innerHeight && bottom > 0) return
  value.value = props.from
  observer = new IntersectionObserver(
    (entries) => {
      if (!entries.at(-1).isIntersecting) return
      observer.disconnect()
      timer = setTimeout(run, props.delay)
    },
    // same margin as directives/reveal.js
    { rootMargin: '0px 0px -8% 0px' },
  )
  observer.observe(target)
  window.addEventListener('beforeprint', finish)
})

// Motion switched off, or the number changed
watch([reducedMotion, () => props.to], finish)

onBeforeUnmount(() => {
  stop()
  window.removeEventListener('beforeprint', finish)
})
</script>

<template>
  <span ref="el" class="count-up">
    <span aria-hidden="true">{{ shown }}</span>
    <span class="visually-hidden">{{ to }}</span>
  </span>
</template>

<style scoped>
.count-up {
  font-variant-numeric: tabular-nums;
}
</style>
