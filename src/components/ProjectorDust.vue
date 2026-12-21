<script setup>
// Dust drifting through the light of the projector. Canvas, decorative; stands still when it isn't
// running and never starts for people who prefer less motion.
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useReducedMotion } from '@/composables/useReducedMotion.js'

const props = defineProps({ running: { type: Boolean, default: true } })

const canvasRef = ref(null)
const reducedMotion = useReducedMotion()
let motes = []
let sprite = null
let resizeObserver = null
let frame = 0
let last = 0

function makeSprite() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 32
  const ctx = canvas.getContext('2d')
  const glow = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
  glow.addColorStop(0, 'rgb(255 244 222 / 1)')
  glow.addColorStop(0.35, 'rgb(255 236 200 / 0.55)')
  glow.addColorStop(1, 'rgb(255 236 200 / 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 32, 32)
  return canvas
}

function makeMotes(area) {
  const count = Math.round(Math.min(60, Math.max(22, area / 22000)))
  return Array.from({ length: count }, () => {
    const near = Math.random() ** 3
    return {
      x: Math.random(),
      y: Math.random(),
      size: 2.5 + near * 9,
      alpha: 0.5 - near * 0.34,
      speed: 6 + near * 16,
      heading: Math.random() * Math.PI * 2,
      phase: Math.random() * Math.PI * 2,
    }
  })
}

function draw(now) {
  const canvas = canvasRef.value
  const dt = Math.min(0.05, (now - last) / 1000 || 0)
  last = now
  const ratio = canvas.width / canvas.clientWidth || 1
  const [w, h] = [canvas.clientWidth, canvas.clientHeight]
  const ctx = canvas.getContext('2d')
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, w, h)
  for (const mote of motes) {
    mote.heading += (Math.sin(now / 2300 + mote.phase) - 0.1) * dt * 0.9
    mote.x = (mote.x + (Math.cos(mote.heading) * mote.speed * dt) / w + 1) % 1
    mote.y = (mote.y + ((Math.sin(mote.heading) - 0.25) * mote.speed * dt) / h + 1) % 1
    ctx.globalAlpha = mote.alpha * (0.55 + 0.45 * Math.sin(now / 900 + mote.phase))
    ctx.drawImage(sprite, mote.x * w, mote.y * h, mote.size, mote.size)
  }
  frame = props.running && !reducedMotion.value ? requestAnimationFrame(draw) : 0
}

function run() {
  if (frame || !props.running || reducedMotion.value || !canvasRef.value?.clientWidth) return
  last = 0
  frame = requestAnimationFrame(draw)
}

function resize() {
  const canvas = canvasRef.value
  const ratio = Math.min(1.5, window.devicePixelRatio || 1)
  canvas.width = Math.round(canvas.clientWidth * ratio)
  canvas.height = Math.round(canvas.clientHeight * ratio)
  if (!motes.length) motes = makeMotes(canvas.clientWidth * canvas.clientHeight)
  run()
}

onMounted(() => {
  sprite = makeSprite()
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(canvasRef.value)
})

watch(() => props.running, run)

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  resizeObserver?.disconnect()
})
</script>

<template>
  <canvas ref="canvasRef" class="dust" aria-hidden="true"></canvas>
</template>

<style scoped>
.dust {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
