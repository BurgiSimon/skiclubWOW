<script setup>
// What you see before the game is loaded (and without JavaScript): one frame of it as SVG.
// Shadows are the same drawings laid flat, like in the game.
const FIRS = [
  ['a', 172, 300, 1.05],
  ['b', 96, 372, 1.1],
  ['a', 232, 470, 0.95],
  ['b', 40, 560, 1.2],
  ['a', 150, 640, 1.15],
  ['b', 1010, 250, 1],
  ['a', 1096, 330, 1.1],
  ['b', 1042, 452, 0.9],
  ['a', 1160, 560, 1.15],
  ['b', 1064, 640, 1.05],
  ['a', 712, 520, 1],
]
const POLES = [
  [330, 180],
  [318, 390],
  [306, 600],
  [872, 180],
  [884, 390],
  [896, 600],
]
</script>

<template>
  <svg
    class="race-still"
    viewBox="0 0 1200 700"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    focusable="false"
  >
    <path fill="#fffbf8" stroke="#ffd5b8" stroke-width="5" d="M342-10 300 710H902L860-10z" />
    <g fill="#a2ade9" class="race-still__shadows">
      <ellipse
        v-for="[kind, x, y, s] in FIRS"
        :key="`s${kind}${x}`"
        :transform="`translate(${x} ${y}) rotate(19) scale(${s})`"
        cx="86"
        cy="0"
        rx="88"
        ry="9"
      />
      <path v-for="[x, y] in POLES" :key="`p${x}${y}`" :d="`M${x} ${y}l62 21-1 3-62-21z`" />
      <path d="m612 330 70 20-8 8-66-18z" />
    </g>
    <g fill="none" stroke="#aeb7ed" stroke-width="4" stroke-linecap="round">
      <path d="M470-20C490 90 640 110 660 200S560 300 594 338" />
      <path d="M484-22C504 82 652 104 674 200S576 296 606 332" />
    </g>
    <path
      v-for="[x, y] in POLES"
      :key="`${x}${y}`"
      stroke="#0a5fc8"
      stroke-width="4"
      stroke-linecap="round"
      :d="`M${x} ${y}v-38`"
    />
    <use
      v-for="[kind, x, y, s] in FIRS"
      :key="`${kind}${x}`"
      :href="`#race-fir-${kind}`"
      :transform="`translate(${x} ${y}) scale(${s})`"
    />
    <use href="#race-rock" transform="translate(420 470)" />
    <g transform="translate(600 334)" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path stroke="#e1231a" stroke-width="4.8" d="M-15.5 -12.8L8.6 26.4" />
      <path stroke="#ffffff" stroke-width="4.8" d="M7 23.9L9.1 27.3" />
      <path stroke="#ffffff" stroke-width="1.5" d="M-13.9 -10.2L-9.2 -2.6" />
      <path stroke="#e1231a" stroke-width="4.8" d="M-4.4 -19.6L19.7 19.6" />
      <path stroke="#ffffff" stroke-width="4.8" d="M18.1 17.1L20.2 20.5" />
      <path stroke="#ffffff" stroke-width="1.5" d="M-2.8 -17L1.9 -9.4" />
      <path stroke="#12151c" stroke-width="7" d="M5.5 -4.1L6.1 -7.6" />
      <path stroke="#946642" stroke-width="7" d="M6.1 -8.6L10.5 -11.7" />
      <path stroke="#946642" stroke-width="7.4" d="M10.5 -11.7L5.2 -22.9" />
      <path stroke="#12151c" stroke-width="7" d="M-5.5 0.1L-5 -3.4" />
      <path stroke="#b98552" stroke-width="7" d="M-5 -4.4L-0.6 -7.5" />
      <path stroke="#b98552" stroke-width="7.4" d="M-0.6 -7.5L0.1 -20.8" />
      <path stroke="#5f6a85" stroke-width="1.8" d="M24.1 -20.8L16.1 -10.5" />
      <path stroke="#202a44" stroke-width="5.6" d="M15.9 -34.3L24.1 -20.8" />
      <path fill="#12151c" d="M20.9 -20.8a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0z" />
      <path stroke="#202a44" stroke-width="16" d="M2.7 -24.9L9.4 -30.9" />
      <path stroke="#38466b" stroke-width="6" d="M-1.9 -24.9L4.8 -30.9" />
      <path stroke="#a9b2c6" stroke-width="16.4" d="M8.4 -30.1L9.4 -31.9" />
      <path stroke="#5f6a85" stroke-width="1.8" d="M0.2 -11.7L-16.3 1.8" />
      <path stroke="#38466b" stroke-width="5.6" d="M2.9 -29.5L0.2 -11.7" />
      <path fill="#12151c" d="M-3 -11.7a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0z" />
      <path fill="#12151c" d="M4.1 -40.9a7.6 7.4 0 1 0 15.2 0a7.6 7.4 0 1 0 -15.2 0z" />
      <path fill="#454f6b" d="M5.7 -43.9a3.4 2.6 0 1 0 6.8 0a3.4 2.6 0 1 0 -6.8 0z" />
      <path fill="#ff6a2b" d="M8.7 -39.3a5.2 3 0 1 0 10.4 0a5.2 3 0 1 0 -10.4 0z" />
      <path fill="#ffcf1a" d="M10 -40a2.1 1.4 0 1 0 4.1 0a2.1 1.4 0 1 0 -4.1 0z" />
    </g>
  </svg>
</template>

<style scoped>
.race-still {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  background: var(--race-snow);
}
</style>
