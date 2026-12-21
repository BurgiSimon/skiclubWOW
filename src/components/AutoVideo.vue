<script setup>
// Muted clip that plays while it is on screen. The still is a lazy <img> underneath, so it also
// shows without JavaScript, on paper and while the clip is loading; the clip itself is only
// fetched once it comes near the viewport.
// Reduced motion and data saver: still + play button, nothing moves until somebody asks for it.
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { useReducedMotion } from '@/composables/useReducedMotion.js'

const props = defineProps({
  src: { type: String, required: true },
  /** Optional VP9 fallback for browsers without H.264 */
  webm: { type: String, default: '' },
  poster: { type: String, required: true },
  /** Describes what is to be seen (alt text) */
  label: { type: String, required: true },
  /** Short name for the play/pause button, e.g. 'Schanze' */
  name: { type: String, default: '' },
  /** false = waits for the button or for play() / restart() */
  autoplay: { type: Boolean, default: true },
  loop: { type: Boolean, default: true },
  /** false = no button on the clip, the parent brings its own controls */
  control: { type: Boolean, default: true },
  /** Bottom corner the button sits in – 'left' if something overlaps the right one */
  controlSide: { type: String, default: 'right' },
  /** CSS object-position, for clips shown in a tighter crop */
  position: { type: String, default: '50% 50%' },
})

const emit = defineEmits(['play', 'pause', 'ended', 'timeupdate', 'error'])

const rootRef = ref(null)
const videoRef = ref(null)
const playing = ref(false)
/** First frame is there: the clip may cover the still */
const started = ref(false)
const near = ref(false)
const printing = ref(false)
const reducedMotion = useReducedMotion()

let visible = false
/** What the visitor asked for: true (play), false (pause) or null (nothing yet) */
let wish = null
let observer = null
let nearObserver = null

function mayAutoplay() {
  return props.autoplay && !reducedMotion.value && !navigator.connection?.saveData
}

async function start() {
  const video = videoRef.value
  if (!video) return
  if (video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) video.load()
  try {
    await video.play()
  } catch (error) {
    // AbortError: paused again before the first frame. NotAllowedError: iOS low power mode.
    // Both simply leave the still and the play button.
    playing.value = !video.paused
    if (error.name === 'NotSupportedError') onError()
  }
}

function sync() {
  if (visible && (wish ?? mayAutoplay())) start()
  else videoRef.value?.pause()
}

/** Plays from where it is, also when only a corner of the clip is on screen. */
function play() {
  wish = true
  return start()
}

function pause() {
  wish = false
  videoRef.value?.pause()
}

function restart() {
  if (videoRef.value) videoRef.value.currentTime = 0
  return play()
}

function toggle() {
  if (videoRef.value?.paused) play()
  else pause()
}

function onPlay() {
  playing.value = true
  emit('play')
}

function onPause() {
  playing.value = false
  emit('pause')
}

function onEnded() {
  wish = null
  emit('ended')
}

function onError() {
  wish = null
  // play() is still pending here; without this the element would count as playing
  videoRef.value?.pause()
  emit('error')
}

function onBeforePrint() {
  printing.value = true
}

watch(reducedMotion, sync)

onMounted(() => {
  // Vue sets `muted` as a property only for elements it creates, not for hydrated ones
  videoRef.value.muted = true
  window.addEventListener('beforeprint', onBeforePrint)

  observer = new IntersectionObserver(
    (entries) => {
      const entry = entries.at(-1)
      // A tall clip on a low screen never shows a third of itself, half a screenful is fine too
      const covers = entry.intersectionRect.height >= (entry.rootBounds?.height ?? Infinity) / 2
      const next = entry.isIntersecting && (entry.intersectionRatio >= 0.33 || covers)
      if (next === visible) return
      visible = next
      sync()
    },
    { threshold: [0, 0.15, 0.33, 0.5, 0.75] },
  )
  observer.observe(rootRef.value)

  nearObserver = new IntersectionObserver(
    (entries) => {
      if (!entries.at(-1).isIntersecting) return
      near.value = true
      nearObserver.disconnect()
    },
    { rootMargin: '60% 0px' },
  )
  nearObserver.observe(rootRef.value)
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeprint', onBeforePrint)
  observer?.disconnect()
  nearObserver?.disconnect()
})

defineExpose({ play, pause, restart, playing })
</script>

<template>
  <div ref="rootRef" class="auto-video" :class="{ 'is-playing': playing, 'has-frame': started }">
    <img
      class="auto-video__still"
      :src="props.poster"
      :alt="props.label"
      :loading="printing ? 'eager' : 'lazy'"
      decoding="async"
      :style="{ objectPosition: props.position }"
    />
    <!-- The still carries the description; the clip is silent and has no native controls -->
    <video
      ref="videoRef"
      :loop="props.loop"
      :preload="near ? 'metadata' : 'none'"
      :style="{ objectPosition: props.position }"
      muted
      playsinline
      disablepictureinpicture
      tabindex="-1"
      aria-hidden="true"
      @play="onPlay"
      @pause="onPause"
      @playing="started = true"
      @ended="onEnded"
      @timeupdate="emit('timeupdate', $event.target.currentTime)"
    >
      <source :src="props.src" type="video/mp4" @error="props.webm || onError()" />
      <source v-if="props.webm" :src="props.webm" type="video/webm" @error="onError" />
    </video>
    <button
      v-if="props.control"
      type="button"
      class="auto-video__toggle"
      :class="`auto-video__toggle--${props.controlSide}`"
      @click="toggle"
    >
      <AppIcon :name="playing ? 'pause' : 'play'" />
      <span class="visually-hidden">Video{{ props.name ? ` «${props.name}»` : '' }}&nbsp;</span>
      <span :class="playing ? 'visually-hidden' : 'auto-video__word'">
        {{ playing ? 'pausieren' : 'abspielen' }}
      </span>
    </button>
  </div>
</template>

<style scoped>
.auto-video {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--c-glacier);
}

.auto-video__still,
.auto-video video {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.auto-video video {
  opacity: 0;
}

.auto-video.has-frame video {
  opacity: 1;
}

/* Sits in the corner like a tab on the print */
.auto-video__toggle {
  position: absolute;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  min-width: 48px;
  height: 48px;
  padding: 0 0.8rem;
  border: 0;
  background: #fff;
  color: var(--c-ink);
  font-size: 1rem;
  font-weight: 750;
  line-height: 1;
}

.auto-video__toggle--right {
  right: 0;
}

.auto-video__toggle--left {
  left: 0;
}

.auto-video__toggle:hover {
  background: var(--c-yellow);
}

.auto-video.is-playing .auto-video__toggle {
  background: var(--c-ink);
  color: #fff;
}

.auto-video.is-playing .auto-video__toggle:hover {
  background: var(--c-red);
}

.auto-video__toggle:focus-visible {
  outline: 3px solid #fff;
  outline-offset: -6px;
  box-shadow: inset 0 0 0 3px var(--c-ink);
}

.auto-video__word::first-letter {
  text-transform: uppercase;
}

.auto-video__toggle .app-icon {
  width: 20px;
  height: 20px;
}
</style>
