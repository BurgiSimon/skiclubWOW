<script setup>
// Live preview of the club pass: the drawing operations of pass/layout.js as SVG, on a card that
// tilts under the pointer and has a hologram sticker.
import { computed, h, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useReducedMotion } from '@/composables/useReducedMotion.js'
import {
  CARD_PATH,
  FOIL,
  FONTS,
  H,
  mixSlope,
  passOps,
  PHOTO,
  photoRect,
  SLOPES,
  SLOT,
  W,
} from '@/pass/layout.js'
import { describePass } from '@/pass/options.js'

const props = defineProps({
  /** { name, kind, level, discipline, stamped, photo: { url, width, height, zoom, cx, cy } | null } */
  pass: { type: Object, required: true },
})
/** Somebody dragged the photo: new centre, 0…1 */
const emit = defineEmits(['move-photo'])

const uid = useId()
const reducedMotion = useReducedMotion()

/* --- The run: morphs from one steepness to the next ------------------------ */

const slope = ref(SLOPES[props.pass.level])
let morph = 0

watch(
  () => props.pass.level,
  (level) => {
    cancelAnimationFrame(morph)
    const to = SLOPES[level]
    if (reducedMotion.value) {
      slope.value = to
      return
    }
    const from = slope.value
    const start = performance.now()
    const step = (time) => {
      const t = Math.min(1, Math.max(0, (time - start) / 750))
      // easeOutBack: the snow settles
      const u = t - 1
      slope.value = t === 1 ? to : mixSlope(from, to, 1 + 2.2 * u ** 3 + 1.2 * u ** 2)
      if (t < 1) morph = requestAnimationFrame(step)
    }
    morph = requestAnimationFrame(step)
  },
)

/* --- Operations → SVG ------------------------------------------------------ */

function transformOf({ move, deg, scale }) {
  const parts = []
  if (move) parts.push(`translate(${move.join(' ')})`)
  if (deg) parts.push(`rotate(${deg})`)
  if (scale && scale !== 1) parts.push(`scale(${scale})`)
  return parts.join(' ') || undefined
}

function draw(op, path) {
  const key = op.key ?? path
  if (op.type === 'path') {
    return h('path', {
      key,
      d: op.d,
      fill: op.fill ?? 'none',
      'fill-rule': op.rule,
      stroke: op.stroke,
      'stroke-width': op.width,
      'stroke-dasharray': op.dash?.join(' '),
    })
  }
  if (op.type === 'text') {
    const font = FONTS[op.font]
    return h(
      'text',
      {
        key,
        x: op.x,
        y: op.y,
        fill: op.fill,
        'text-anchor': op.anchor,
        style: {
          fontFamily: font.family,
          fontWeight: op.weight ?? font.weight,
          fontStretch: font.stretch[0],
          fontSize: `${op.size}px`,
          letterSpacing: op.tracking ? `${op.tracking}em` : undefined,
        },
      },
      op.value,
    )
  }
  if (op.type === 'image') {
    return h('image', {
      key,
      href: op.photo.url,
      x: op.x,
      y: op.y,
      width: op.w,
      height: op.h,
      preserveAspectRatio: 'none',
    })
  }
  const items = op.items.map((item, i) => draw(item, `${key}-${i}`))
  const clipId = op.clip ? `${uid}-${key}` : undefined
  return h('g', { key, transform: transformOf(op), opacity: op.opacity }, [
    op.clip ? h('clipPath', { id: clipId }, [h('path', { d: op.clip })]) : null,
    h('g', { 'clip-path': clipId && `url(#${clipId})`, class: op.key && `pass-${op.key}` }, items),
  ])
}

const Artwork = () => passOps(props.pass, slope.value).map((op, i) => draw(op, `op-${i}`))

const label = computed(() => describePass(props.pass))

/* --- Tilt and foil ----------------------------------------------------------
   Only transforms of a few layers, written directly: a custom property on the root would restyle
   the whole drawing with every frame, and moving gradients would repaint it. */

const root = ref(null)
const card = ref(null)
const rainbow = ref(null)
const rays = ref(null)
const sheen = ref(null)
let tilt = { x: 0, y: 0 }
let light = 0
let frame = 0
let visible = false
let observer = null

/** The light comes round again: 0 is the middle of the card, beyond ±100 % nothing of it shows */
const around = (percent) => ((((percent + 125) % 250) + 250) % 250) - 125

function apply() {
  frame = 0
  if (!root.value) return
  const { x, y } = tilt
  card.value.style.transform = `rotateX(${y * -7}deg) rotateY(${x * 9}deg)`
  rainbow.value.style.transform = `rotate(${x * 160 + y * 90 + light * 200}deg)`
  rays.value.style.transform = `rotate(${x * 40 + light * 60}deg)`
  sheen.value.style.transform = `translateX(${around(x * 90 + light * 60)}%)`
}

function tiltTo(x, y) {
  tilt = { x, y }
  frame ||= requestAnimationFrame(apply)
}

function onPointerMove(event) {
  if (reducedMotion.value || event.pointerType === 'touch' || drag) return
  const box = root.value.getBoundingClientRect()
  tiltTo(
    ((event.clientX - box.left) / box.width) * 2 - 1,
    ((event.clientY - box.top) / box.height) * 2 - 1,
  )
}

function onPointerLeave() {
  tiltTo(0, 0)
}

// Without a mouse the foil catches the light while the page scrolls
function onScroll() {
  if (!visible || reducedMotion.value) return
  frame ||= requestAnimationFrame(() => {
    light = window.scrollY / 260 + root.value.getBoundingClientRect().top / 900
    apply()
  })
}

onMounted(() => {
  if (!window.matchMedia('(hover: none)').matches) return
  observer = new IntersectionObserver((entries) => {
    visible = entries.at(-1).isIntersecting
  })
  observer.observe(root.value)
  window.addEventListener('scroll', onScroll, { passive: true })
})

onBeforeUnmount(() => {
  observer?.disconnect()
  window.removeEventListener('scroll', onScroll)
  cancelAnimationFrame(morph)
  cancelAnimationFrame(frame)
})

/* --- Photo: drag it, tap the new centre, or use the arrow keys ---------------- */

const percent = (value, of) => `${(value / of) * 100}%`
const photoBox = {
  left: percent(PHOTO.x, W),
  top: percent(PHOTO.y, H),
  width: percent(PHOTO.w, W),
  height: percent(PHOTO.h - 60, H),
}
const slotBox = {
  left: percent(SLOT.x, W),
  top: percent(SLOT.y, H),
  width: percent(SLOT.w, W),
  height: percent(SLOT.h, H),
}
const foilBox = {
  left: percent(FOIL.x - FOIL.r, W),
  top: percent(FOIL.y - FOIL.r, H),
  width: percent(FOIL.r * 2, W),
}

let drag = null

const clamp = (value) => Math.min(1, Math.max(0, value))

/** Current centre of the photo, limited to what the crop really shows */
function centre() {
  const { x, y, w, h: height } = photoRect(props.pass.photo)
  return {
    cx: w > PHOTO.w ? (PHOTO.x + PHOTO.w / 2 - x) / w : 0.5,
    cy: height > PHOTO.h ? (PHOTO.y + PHOTO.h / 2 - y) / height : 0.5,
    w,
    h: height,
  }
}

function startDrag(event) {
  if (event.button) return
  drag = {
    x: event.clientX,
    y: event.clientY,
    unit: W / root.value.offsetWidth,
    from: centre(),
    moved: false,
  }
  event.currentTarget.setPointerCapture(event.pointerId)
  tiltTo(0, 0)
}

function onDrag(event) {
  if (!drag) return
  const { from, unit } = drag
  const [dx, dy] = [event.clientX - drag.x, event.clientY - drag.y]
  // A finger never stays quite still
  drag.moved ||= Math.hypot(dx, dy) > 6
  if (!drag.moved) return
  emit('move-photo', {
    cx: clamp(from.cx - (dx * unit) / from.w),
    cy: clamp(from.cy - (dy * unit) / from.h),
  })
}

/** Without having moved it was a tap: that spot of the picture becomes the centre */
function endDrag(event) {
  if (drag && !drag.moved && event.type === 'pointerup') {
    const { x, y, w, h: height } = photoRect(props.pass.photo)
    emit('move-photo', {
      cx: clamp((PHOTO.x + event.offsetX * drag.unit - x) / w),
      cy: clamp((PHOTO.y + event.offsetY * drag.unit - y) / height),
    })
  }
  drag = null
}

const ARROWS = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }

function onPhotoKey(event) {
  const step = ARROWS[event.key]
  if (!step) return
  event.preventDefault()
  const from = centre()
  emit('move-photo', {
    cx: clamp(from.cx + (step[0] * 12) / from.w),
    cy: clamp(from.cy + (step[1] * 12) / from.h),
  })
}
</script>

<template>
  <div ref="root" class="skipass" @pointermove="onPointerMove" @pointerleave="onPointerLeave">
    <div ref="card" class="skipass__card">
      <span class="skipass__shadow" aria-hidden="true"><i :style="slotBox" /></span>
      <svg
        class="skipass__art"
        :viewBox="`0 0 ${W} ${H}`"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        :aria-label="label"
      >
        <clipPath :id="`${uid}-card`">
          <path :d="CARD_PATH" clip-rule="evenodd" />
        </clipPath>
        <g :clip-path="`url(#${uid}-card)`" aria-hidden="true">
          <Artwork />
        </g>
      </svg>
      <span class="skipass__foil" :style="foilBox" aria-hidden="true">
        <span ref="rainbow" class="skipass__rainbow" />
        <span ref="rays" class="skipass__rays" />
        <span class="skipass__boot" />
      </span>
      <span class="skipass__sheen" aria-hidden="true"><i ref="sheen" /></span>
      <button
        v-if="pass.photo"
        type="button"
        class="skipass__photo"
        :style="photoBox"
        aria-label="Bildausschnitt verschieben: ziehen, auf die neue Mitte tippen oder Pfeiltasten"
        @pointerdown="startDrag"
        @pointermove="onDrag"
        @pointerup="endDrag"
        @pointercancel="endDrag"
        @keydown="onPhotoKey"
      />
    </div>
  </div>
</template>

<style scoped>
.skipass {
  perspective: 1400px;
  container-type: inline-size;
}

.skipass__card {
  position: relative;
  aspect-ratio: 1000 / 630;
  border-radius: 3.8cqw;
}

/* Layers of their own, so that the drawing underneath is not painted again */
.skipass__rainbow,
.skipass__rays,
.skipass__sheen i {
  position: absolute;
  inset: 0;
  will-change: transform;
}

/* They follow the pointer (and return) smoothly */
@media (hover: hover) {
  .skipass__card,
  .skipass__rainbow,
  .skipass__rays,
  .skipass__sheen i {
    transition: transform 0.35s var(--ease-out);
  }
}

.skipass__shadow {
  position: absolute;
  inset: 0;
  border-radius: 3.8cqw;
  box-shadow:
    0 1px 0 1px rgb(60 4 0 / 0.25),
    0 1.2cqw 2.4cqw -0.6cqw rgb(60 4 0 / 0.55),
    0 6cqw 9cqw -4cqw rgb(60 4 0 / 0.75);
}

/* What shows through the hole */
.skipass__shadow i {
  position: absolute;
  border-radius: 1.5cqw;
  background: rgb(60 4 0 / 0.6);
}

.skipass__art {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  font-kerning: normal;
  user-select: none;
}

.skipass__art :deep(path) {
  transition:
    fill 0.45s ease,
    stroke 0.45s ease;
}

.skipass__art :deep(.pass-stamp) {
  animation: stamp 0.34s cubic-bezier(0.2, 0.9, 0.3, 1.2) backwards;
}

@keyframes stamp {
  from {
    opacity: 0;
    transform: scale(2.1) rotate(7deg);
  }
}

/* Hologram sticker: rainbow rays around the club boot */
.skipass__foil {
  position: absolute;
  aspect-ratio: 1;
  border-radius: 50%;
  box-shadow: 0 0.2cqw 0.6cqw rgb(11 16 32 / 0.4);
}

.skipass__rainbow,
.skipass__rays {
  border-radius: 50%;
}

.skipass__rainbow {
  background: conic-gradient(#ff9ec4, #ffe58a, #9df7c1, #8fd8ff, #c5a6ff, #ff9ec4);
}

.skipass__rays {
  background: repeating-conic-gradient(
    rgb(255 255 255 / 0.55) 0 4deg,
    rgb(255 255 255 / 0) 4deg 10deg
  );
}

.skipass__foil::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  box-shadow: inset 0 0 0 0.4cqw rgb(255 255 255 / 0.75);
}

.skipass__boot {
  position: absolute;
  inset: 20%;
  background: var(--c-ink);
  opacity: 0.82;
  -webkit-mask: url('../assets/brand/boot.svg') center / contain no-repeat;
  mask: url('../assets/brand/boot.svg') center / contain no-repeat;
}

/* Light running over the plastic */
.skipass__sheen {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: inherit;
  pointer-events: none;
}

.skipass__sheen i {
  background: linear-gradient(
    112deg,
    rgb(255 255 255 / 0) 24%,
    rgb(255 255 255 / 0.28) 43%,
    rgb(255 255 255 / 0.06) 54%,
    rgb(255 255 255 / 0.2) 61%,
    rgb(255 255 255 / 0) 81%
  );
}

.skipass__photo {
  position: absolute;
  padding: 0;
  border: 0;
  background: none;
  cursor: grab;
  touch-action: none;
}

.skipass__photo:focus-visible {
  outline: 3px solid var(--c-red);
  outline-offset: -3px;
  box-shadow: inset 0 0 0 6px #fff;
}

.skipass__photo:active {
  cursor: grabbing;
}
</style>
