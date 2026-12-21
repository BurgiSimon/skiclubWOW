import { computed, onBeforeUnmount, onMounted, readonly, ref } from 'vue'
import { BOTTOM_M, TOP_M } from '@/terrain/constants.js'

// Where the visitor is on the way down: scroll progress as altitude.
// One scroll listener for the whole site (header, altimeter rail).

const progress = ref(0)
const scrolled = ref(false)
const scripted = ref(false)
/**
 * For styles that move with the page. Stays 0 where a CSS scroll timeline does it: that runs off
 * the main thread, so scrolling stays smooth on phones.
 */
const styleProgress = computed(() => (scripted.value ? progress.value : 0))
let users = 0
let ticking = false

function measure() {
  ticking = false
  const max = document.documentElement.scrollHeight - window.innerHeight
  progress.value = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
  scrolled.value = window.scrollY > 24
}

function onScroll() {
  if (ticking) return
  ticking = true
  requestAnimationFrame(measure)
}

/** In steps of 10 m: a new number repaints the header, and that costs a phone part of a frame. */
export const altitudeAt = (p) =>
  Math.min(TOP_M, Math.round((TOP_M + (BOTTOM_M - TOP_M) * p) / 10) * 10)

export function useDescent() {
  onMounted(() => {
    if (users++ === 0) {
      window.addEventListener('scroll', onScroll, { passive: true })
      window.addEventListener('resize', onScroll, { passive: true })
      scripted.value = !CSS.supports('animation-timeline: scroll()')
    }
    measure()
  })
  onBeforeUnmount(() => {
    if (--users === 0) {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  })
  return { progress: readonly(progress), scrolled: readonly(scrolled), styleProgress }
}
