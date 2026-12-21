<script setup>
// Type "ski" anywhere (or nudge the boot in the footer) and the boot takes a run down the page.
import { nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { useToast } from '@/composables/useUi.js'
import { useReducedMotion } from '@/composables/useReducedMotion.js'

const running = ref(false)
const canvas = useTemplateRef('canvas')
const reducedMotion = useReducedMotion()
const { show } = useToast()
let buffer = ''
let stopRun = null
let unmounted = false

async function trigger() {
  if (running.value) return
  show(
    reducedMotion.value
      ? 'Bravo, Geheimcode gfunde! D’Abfahrt fallt hüt us – weniger Bewegig.'
      : 'Bravo, Geheimcode gfunde! Dr Skischue macht e Abfahrt.',
    { icon: '🎿', lang: 'gsw' },
  )
  if (reducedMotion.value) return
  running.value = true
  try {
    const [{ startRun }] = await Promise.all([import('./egg/run.js'), nextTick()])
    if (unmounted) return
    stopRun = startRun(canvas.value, () => (running.value = false))
  } catch {
    running.value = false // offline after a deploy: no run today, but the next try may work
  }
}

function onKeydown(event) {
  if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return
  if (event.key.length !== 1 || event.metaKey || event.ctrlKey || event.altKey) return
  buffer = (buffer + event.key.toLowerCase()).slice(-3)
  if (buffer === 'ski') {
    buffer = ''
    trigger()
  }
}

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
  window.addEventListener('skiclub:abfahrt', trigger)
})

onBeforeUnmount(() => {
  unmounted = true
  stopRun?.()
  document.removeEventListener('keydown', onKeydown)
  window.removeEventListener('skiclub:abfahrt', trigger)
})
</script>

<template>
  <canvas v-if="running" ref="canvas" class="egg" aria-hidden="true" />
</template>

<style scoped>
.egg {
  position: fixed;
  inset: 0;
  z-index: 60;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
