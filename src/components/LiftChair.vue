<script setup>
// A double chair with whoever sits on it. The origin (0, 0) is the grip on the cable. Drawn slightly
// from the front: things on the far side sit DEPTH further right and up.
import LiftRider from './LiftRider.vue'

defineProps({
  /** 0–2 looks from chair-lift.js. An empty chair carries a sign instead. */
  riders: { type: Array, required: true },
})

const DEPTH = { x: 31, y: -15 }
</script>

<template>
  <svg class="chair" viewBox="-70 -14 230 296" aria-hidden="true" focusable="false">
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <!-- grip and hanger -->
      <path class="tube" d="M0 2V38C0 62 -22 62 -30 82Q-33 92 -33 104V128" />
      <path class="tube tube--fill" d="M0 2V38C0 62 -22 62 -30 82Q-33 92 -33 104V128" />
      <path class="shape" d="M-10 -5H10V7H-10Z" fill="#5d7390" />

      <!-- back rest and seat: three slats each -->
      <path class="tube" d="M-46 126V193H16M-19 112V179H43" />
      <path class="tube tube--fill" d="M-46 126V193H16M-19 112V179H43" />
      <path
        v-for="y in [122, 139, 156]"
        :key="y"
        class="shape"
        :d="`M-47 ${y}L-18 ${y - 15}V${y - 3}L-47 ${y + 12}Z`"
        fill="var(--c-red)"
      />
      <path
        v-for="x in [-42, -23, -4]"
        :key="x"
        class="shape"
        :d="`M${x} 193L${x + 27} 179H${x + 41}L${x + 14} 193Z`"
        fill="var(--c-red)"
      />
      <path class="shape" d="M-44 193H14V199H-44Z" fill="#b81710" />

      <!-- passengers, far side first -->
      <LiftRider
        v-if="riders[1]"
        :look="riders[1]"
        :transform="`translate(${-13 + DEPTH.x} ${187 + DEPTH.y})`"
      />
      <LiftRider v-if="riders[0]" :look="riders[0]" transform="translate(-14 189)" />

      <!-- safety bar: across the laps, or folded up and waiting -->
      <template v-if="riders.length">
        <path class="tube" d="M-46 142C-30 152 0 164 26 163L52 150" />
        <path class="tube tube--fill" d="M-46 142C-30 152 0 164 26 163L52 150" />
      </template>
      <template v-else>
        <path class="tube" d="M-33 112C-22 88 6 74 34 78L62 64" />
        <path class="tube tube--fill" d="M-33 112C-22 88 6 74 34 78L62 64" />
        <g class="chair__sign">
          <path class="shape" d="M-32 124H50V186H-32Z" fill="#fff" />
          <path class="line" d="M-26 130H-24M42 130H44M-26 180H-24M42 180H44" stroke-width="3" />
          <text class="chair__du" x="11" y="170">Du?</text>
        </g>
      </template>
    </g>
  </svg>
</template>

<style scoped>
.chair {
  display: block;
  overflow: visible;
}

.shape {
  stroke: var(--c-ink);
  stroke-width: 3;
}

.line {
  stroke: var(--c-ink);
}

.chair__sign {
  transform: rotate(-5deg);
  transform-origin: 8px 158px;
  transition: transform 0.35s var(--ease-spring);
}

.chair__du {
  font-family: var(--font-hand);
  font-size: 45px;
  text-anchor: middle;
  fill: var(--c-red);
}

.tube {
  stroke: var(--c-ink);
  stroke-width: 9;
}

.tube--fill {
  stroke: #dfe9f3;
  stroke-width: 3.4;
}
</style>
