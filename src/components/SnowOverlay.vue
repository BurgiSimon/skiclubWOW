<script setup>
// The «Schneekanone»: snow over the whole page, and it stays where it lands (snow/snowpack.js).
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

const canvas = useTemplateRef('canvas')
let snowpack = null
let switchedOff = false

onMounted(async () => {
  const { createSnowpack } = await import('./snow/snowpack.js')
  if (switchedOff) return
  // The cannon stands where it was switched on: at the snowflake button in the header
  const button = document.querySelector('.snow-toggle')?.getBoundingClientRect()
  snowpack = createSnowpack(canvas.value, {
    x: button ? button.left + button.width / 2 : window.innerWidth * 0.92,
    y: button ? button.top + button.height / 2 : 32,
  })
})

// The canvas stays in the page until its leave transition ends (see below) – time to melt
onBeforeUnmount(() => {
  switchedOff = true
  snowpack?.melt()
})
</script>

<template>
  <canvas ref="canvas" class="snow-overlay" aria-hidden="true" />
</template>

<style scoped>
.snow-overlay {
  position: fixed;
  inset: 0;
  z-index: 40;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

/* Overrides the page's «fade» transition: appears at once, melts before it disappears */
.snow-overlay.fade-enter-active {
  transition: none;
}

.snow-overlay.fade-enter-from {
  opacity: 1;
}

.snow-overlay.fade-leave-active {
  transition: opacity 0.4s linear 1.5s;
}
</style>
