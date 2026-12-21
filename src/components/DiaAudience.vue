<script setup>
// The view from the last row at the Diaabend: heads in front of the screen, seen from behind.
// Eight of them, like the founders – plus one of the dwarfs, who still hopes to be admitted.
// Drawn in currentColor, seams in a faint white. Purely decorative.

defineProps({
  /** Sway a little, like people on beer benches do */
  swaying: { type: Boolean, default: false },
  /** Goes up by one with every slide: somebody drinks to that */
  round: { type: Number, default: 0 },
})

// x = centre of the head, y = how low somebody sits, s = size, tilt in degrees
const people = [
  { x: 58, y: 22, s: 1.04, tilt: 3, hat: 'pompom', yoke: true },
  { x: 205, y: 6, s: 1.12, tilt: -2, hat: 'helmet' },
  { x: 356, y: 34, s: 0.98, tilt: 4, hat: 'cap', yoke: true },
  { x: 500, y: 14, s: 1.08, tilt: -3, hat: 'beanie' },
  { x: 604, y: 56, s: 0.8, tilt: 2, hat: 'dwarf' },
  { x: 708, y: 8, s: 1.1, tilt: 3, hat: 'pompom', yoke: true },
  { x: 862, y: 26, s: 1.02, tilt: -4, hat: 'hair', cheers: true },
  { x: 1012, y: 4, s: 1.12, tilt: 2, hat: 'helmet', yoke: true },
  { x: 1152, y: 24, s: 1.02, tilt: -3, hat: 'beanie' },
]
</script>

<template>
  <svg
    class="audience"
    :class="{ 'is-swaying': swaying }"
    viewBox="0 0 1200 200"
    preserveAspectRatio="xMidYMax slice"
    fill="currentColor"
    aria-hidden="true"
    focusable="false"
  >
    <g
      v-for="(p, i) in people"
      :key="i"
      :transform="`translate(${p.x} ${92 + p.y}) rotate(${p.tilt}) scale(${p.s})`"
    >
      <g class="audience__person" :style="{ '--i': i }">
        <!-- an arm with a glass goes up on every third slide -->
        <g v-if="p.cheers" class="audience__arm" :class="{ 'is-up': round % 3 === 2 }">
          <path d="M46 78 70 6c2-6 6-9 11-8s8 6 7 12L78 96z" />
          <path d="M62-42h30v46a4 4 0 0 1-4 4H66a4 4 0 0 1-4-4z" />
          <path d="M92-34h8a7 7 0 0 1 7 7v14a7 7 0 0 1-7 7h-8v-7h7v-14h-7z" />
          <path d="M60-40c-5-11 7-17 12-10 4-9 18-7 18 2 6 0 7 6 3 9z" />
          <path class="seam" d="M69-32V0M77-32V0M85-32V0" />
        </g>

        <!-- winter jacket: collar, shoulders, on some the light yoke of the club jacket -->
        <path
          d="M-25 6c0-9 50-9 50 0l3 9c26 5 47 15 51 42 3 24 4 70 5 120H-84c1-50 2-96 5-120 4-27 25-37 51-42z"
        />
        <path class="seam" d="M-27 14c16 7 38 7 54 0" />
        <path v-if="p.yoke" class="seam seam--yoke" d="M-76 66c40 18 112 18 152 0" />

        <!-- head and ears -->
        <ellipse cy="-24" rx="27" ry="32" />
        <path d="M-27-26c-8-3-9 13 1 15zM27-26c8-3 9 13-1 15z" />

        <template v-if="p.hat === 'pompom'">
          <path d="M-32-28v-9c0-4 2-6 4-7 0-40 56-40 56 0 2 1 4 3 4 7v9c-18 5-46 5-64 0z" />
          <path
            d="M0-98c4-5 10-2 10 3 6 0 8 6 4 10 3 5-1 10-6 9-1 6-9 7-12 3-5 4-12 0-11-5-6 0-8-7-4-10-4-5 0-10 5-10 1-6 9-7 14 0z"
          />
          <path class="seam" d="M-28-43c17 5 39 5 56 0M-18-40v11M-6-39v11M6-39v11M18-40v11" />
        </template>

        <template v-else-if="p.hat === 'beanie'">
          <path
            d="M-32-26v-10c0-4 1-6 4-7-3-22 6-38 21-41 12-3 27 1 33 12 5 9 5 20 2 29 3 1 4 3 4 7v10c-18 5-46 5-64 0z"
          />
          <path class="seam" d="M-28-42c17 5 39 5 56 0" />
        </template>

        <template v-else-if="p.hat === 'helmet'">
          <path
            d="M-38-28c-1-60 77-60 76 0 0 14-3 24-10 28-5 3-10-1-13-3h-30c-3 2-8 6-13 3-7-4-10-14-10-28z"
          />
          <!-- the strap of the goggles -->
          <path
            d="M-41-44c-3 0-4 2-4 4v10c0 2 1 4 4 4h5v-18zM41-44c3 0 4 2 4 4v10c0 2-1 4-4 4h-5v-18z"
          />
          <path class="seam" d="M-37-42c22 7 52 7 74 0M-37-27c22 7 52 7 74 0M-6-37v14M6-37v14" />
        </template>

        <template v-else-if="p.hat === 'cap'">
          <path
            d="M-30-32c-2-42 56-46 60-8 10 0 24 3 31 9 2 3-1 5-4 5-16-2-32 0-46 3-14 2-28 0-41-9z"
          />
          <path class="seam" d="M30-40c-12 8-34 12-50 9M0-70v28" />
        </template>

        <path
          v-else-if="p.hat === 'hair'"
          d="M-28-14c-8-14-9-38 3-46-1-5 5-7 9-4 5-7 14-6 17-2 8-4 18-1 20 6 13 5 16 30 7 46-4 5-9 9-14 10h-28c-5-1-10-5-14-10z"
        />

        <template v-else-if="p.hat === 'dwarf'">
          <path
            d="M-36-26c1-26 8-50 24-66 10-10 26-17 40-14 9 2 13 9 10 13-4 6-13 2-17 9 8 16 14 36 15 58z"
          />
          <path d="M-40-34h80c4 0 5 3 5 7s-1 7-5 7h-80c-4 0-5-3-5-7s1-7 5-7z" />
          <path d="M-30-22c-9 14-10 34 0 48h60c10-14 9-34 0-48z" />
          <path class="seam" d="M-38-20c24 4 52 4 76 0" />
        </template>
      </g>
    </g>
  </svg>
</template>

<style scoped>
.audience {
  display: block;
  width: 100%;
  /* on narrow screens a min-height from outside keeps the heads big and crops the outer seats */
  aspect-ratio: 6;
  overflow: visible;
  pointer-events: none;
}

.seam {
  fill: none;
  stroke: rgb(255 255 255 / 0.16);
  stroke-width: 1.6;
  stroke-linecap: round;
}

.audience__person {
  transform-box: fill-box;
  transform-origin: 50% 100%;
}

.is-swaying .audience__person {
  animation: sway calc(5.5s + var(--i) * 0.7s) ease-in-out calc(var(--i) * -1.9s) infinite alternate;
}

@keyframes sway {
  from {
    transform: rotate(-1.1deg) translateY(1.5px);
  }

  to {
    transform: rotate(1.3deg);
  }
}

.audience__arm {
  transform: rotate(46deg) translateY(90px);
  transform-origin: 46px 78px;
  transition: transform 0.7s var(--ease-spring);
}

.audience__arm.is-up {
  transform: none;
}
</style>
