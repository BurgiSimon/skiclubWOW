<script setup>
// One passenger, drawn in profile and looking uphill. Origin = where the jeans meet the seat.
// Limbs are fat lines drawn twice (ink, then colour), so every outline is equally thick.
// Nothing in here is animated: a moving limb would repaint its whole chair in every frame. The
// swinging comes from the chair, which ChairLift.vue moves with cheap transforms.
defineProps({
  look: { type: Object, required: true },
})
</script>

<template>
  <g class="rider" fill="none">
    <g
      v-for="leg in ['far', 'near']"
      :key="leg"
      :transform="leg === 'far' ? 'translate(11 -5)' : ''"
    >
      <!-- skis are heavy: they pull the tips down a little -->
      <g transform="translate(35 -8) rotate(5)">
        <path class="ink" d="M0 0 2 34" stroke-width="20" />
        <path d="M0 0 2 34" :stroke="look.pants" stroke-width="14" />
        <!-- ski, binding, boot -->
        <path class="ink" d="M-48 67H66Q79 67 87 55" stroke-width="9" />
        <path d="M-48 67H66Q79 67 87 55" :stroke="look.ski" stroke-width="3.6" />
        <path class="line" d="M-13 62.500H-4M22 62.500H31" stroke-width="4" />
        <path
          class="boot"
          d="M-9.5 26 13 22.5 15.5 40Q29 43 30 54V60.500H-12.500L-11 44Z"
          :fill="leg === 'near' ? '#f4f8fc' : '#c9d8e8'"
        />
        <path class="line" d="M2 33 14 31M4 44.5 17 42M-12 52H29" stroke-width="2.2" />
      </g>
      <path class="ink" d="M-3 -8 35 -9" stroke-width="20" />
      <path d="M-3 -8 35 -9" :stroke="look.pants" stroke-width="14" />
      <path d="M35 -9 36.4 9" :stroke="look.pants" stroke-width="14" stroke-linecap="butt" />
    </g>

    <!-- scarf blowing in the headwind, behind the jacket -->
    <path
      v-if="look.scarf"
      class="shape rider__scarf"
      d="M-3 -58C-16 -62 -26 -50 -46 -58L-50 -47C-30 -38 -16 -46 -2 -48Z"
      :fill="look.scarf"
    />

    <!-- jacket -->
    <path
      class="shape"
      d="M-14 1C-19 -18 -17 -40 -9 -52Q-4 -59 5 -58 14 -57 17 -46C21 -32 21 -15 17 1Q2 5 -14 1Z"
      :fill="look.jacket"
    />
    <path
      v-if="look.yoke !== look.jacket"
      d="M-15 -33C-13 -43 -11 -49 -8 -51.500Q-3 -57.5 5 -56.5 13 -55.5 15.6 -45.500L18 -34Q2 -26 -15 -33Z"
      :fill="look.yoke"
    />
    <path class="line" d="M-15.5 -6Q2 -2 18 -6" stroke-width="2.2" />

    <!-- head -->
    <g transform="translate(5 -76) rotate(-3) scale(1.1)">
      <circle class="shape" r="14.5" :fill="look.skin" />
      <path class="shape" d="M13 1.500Q20 5 13.5 8" :fill="look.skin" />
      <path class="line" d="M5.5 9.500Q9.5 11 11.5 8" stroke-width="2.2" />

      <template v-if="look.hat === 'helmet'">
        <path
          class="shape"
          d="M-15.5 7C-21 -10 -10 -22 2 -21.5 12 -21 17.5 -14 17.5 -6L5 -6.500Q0 -5 .5 2 0 9.5 -7 10.5 -13 11.5 -15.5 7Z"
          :fill="look.hatColor"
        />
        <path
          v-if="look.founder"
          d="M-9.5 -16.500C-4 -20.5 6 -21 11.5 -15.5"
          stroke="#e1231a"
          stroke-width="4"
          stroke-linecap="butt"
        />
        <path v-else d="M-11 -12Q-8 -17 -2 -18" stroke="#fff" stroke-width="2.2" opacity=".6" />
      </template>
      <template v-else>
        <circle
          v-if="look.hat === 'bobble'"
          class="shape"
          cx="-5"
          cy="-26"
          r="6"
          :fill="look.hatColor === '#ffffff' ? '#e1231a' : '#ffffff'"
        />
        <path
          class="shape"
          d="M-16 -4C-18 -20 -8 -25 1 -24.5 11 -24 17 -16 16 -6Z"
          :fill="look.hatColor"
        />
        <path class="ink" d="M-14.5 -4.5 14 -7.5" stroke-width="10" />
        <path
          d="M-14.5 -4.5 14 -7.5"
          :stroke="look.hatColor === '#ffffff' ? '#e1231a' : '#ffffff'"
          stroke-width="4.5"
        />
      </template>

      <!-- goggles -->
      <path class="line" d="M6 0 -15 -1.5" stroke-width="4" />
      <path
        class="shape"
        d="M7 -5.500H14.500Q19 -5.5 19 -1V1.500Q19 5.5 14.5 5.500H11Q5 5.5 5 0 5 -5.5 7 -5.500Z"
        :fill="look.lens"
      />
      <path d="M10 2 13 -2.5" stroke="#fff" stroke-width="2" />
    </g>

    <!-- arm -->
    <g v-if="look.arm === 'wave'">
      <path class="ink" d="M2 -44 20 -52 27 -78" stroke-width="16" />
      <path d="M2 -44 20 -52 27 -78" :stroke="look.jacket" stroke-width="10" />
      <circle class="shape" cx="28.5" cy="-85" r="6.5" fill="#262e40" />
    </g>
    <g v-else-if="look.arm === 'can'">
      <path class="ink" d="M1 -43 12 -24 31 -33" stroke-width="16" />
      <path d="M1 -43 12 -24 31 -33" :stroke="look.jacket" stroke-width="10" />
      <path class="shape" d="M30 -53H41V-34H30Z" fill="#1b62c4" />
      <path d="M31.5 -44H39.5" stroke="#fff" stroke-width="3" stroke-linecap="butt" />
      <circle class="shape" cx="34" cy="-34" r="6.2" fill="#262e40" />
    </g>
    <g v-else>
      <g v-if="look.arm === 'poles'">
        <path class="line" d="M30 -44 45 34M36 -46 51 32" stroke-width="3" />
        <path class="line" d="M39 28 48 26M45 26 54 24" stroke-width="2.6" />
      </g>
      <path class="ink" d="M1 -43 11 -23 32 -27" stroke-width="16" />
      <path d="M1 -43 11 -23 32 -27" :stroke="look.jacket" stroke-width="10" />
      <circle class="shape" cx="35" cy="-28" r="6.2" fill="#262e40" />
    </g>
  </g>
</template>

<style scoped>
.rider path {
  stroke-linejoin: round;
}

.rider path:not([stroke-linecap]) {
  stroke-linecap: round;
}

.shape,
.boot {
  stroke: var(--c-ink);
  stroke-width: 3;
}

.ink,
.line {
  stroke: var(--c-ink);
}
</style>
