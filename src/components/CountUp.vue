<script setup>
// Counts up to `to` once visible. Screen readers always get the final value.
// Inside a v-reveal element it waits for that element to reveal (plus `delay` ms),
// so the count is not over before the card has faded in.
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useReducedMotion } from '@/composables/useReducedMotion.js'

const props = defineProps({
  to: { type: Number, required: true },
  from: { type: Number, default: 0 },
  duration: { type: Number, default: 1400 },
  /** Start delay in ms after the element (or its v-reveal parent) comes into view */
  delay: { type: Number, default: 0 },
})

const el = ref(null)
const value = ref(props.from)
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

onMounted(async () => {
  if (reducedMotion.value || !('IntersectionObserver' in window)) {
    value.value = props.to
    return
  }
  // v-reveal on a parent is mounted after this child, so wait a tick for data-reveal
  await nextTick()
  if (!el.value) return
  const target = el.value.closest('[data-reveal]') ?? el.value
  observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      timer = setTimeout(run, props.delay)
    },
    // same margin as directives/reveal.js
    { rootMargin: '0px 0px -8% 0px' },
  )
  observer.observe(target)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  clearTimeout(timer)
  cancelAnimationFrame(frame)
})
</script>

<template>
  <span ref="el" class="count-up">
    <span aria-hidden="true">{{ value }}</span>
    <span class="visually-hidden">{{ to }}</span>
  </span>
</template>

<style scoped>
.count-up {
  font-variant-numeric: tabular-nums;
}
</style>
