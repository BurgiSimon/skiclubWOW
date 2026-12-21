<script setup>
// Round lift signs in the manner of the Swiss ropeway pictograms: blue = do it, red ring = don't.
// Purely the drawing – the wording belongs next to it.
defineProps({
  /** 'buegel' | 'spitzen' | 'klappe' | 'verbot' */
  type: { type: String, required: true },
})
</script>

<template>
  <svg class="lift-sign" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
    <circle v-if="type !== 'verbot'" cx="60" cy="60" r="59" fill="var(--c-blue)" />
    <circle v-else cx="60" cy="60" r="59" fill="#fff" />

    <g
      :transform="type === 'verbot' ? 'translate(4 18) scale(0.8)' : undefined"
      fill="none"
      :stroke="type === 'verbot' ? 'var(--c-ink)' : '#fff'"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <!-- Chair with passenger, seen from the side -->
      <template v-if="type === 'buegel' || type === 'spitzen'">
        <path d="M33 80V50Q33 27 52 11" stroke-width="5" />
        <path d="M33 82H64" stroke-width="5" />
        <circle cx="49" cy="42" r="8" fill="#fff" stroke="none" />
        <path d="M46 58V71H67" stroke-width="12" />
      </template>

      <template v-if="type === 'buegel'">
        <path d="M68 72L71 91" stroke-width="8.5" />
        <path d="M58 98H86Q93 98 95 91" stroke-width="5" />
        <path d="M37 29Q76 18 85 56" stroke-width="5" />
        <path d="M81 58H91" stroke-width="7" />
        <path d="M80 17Q97 24 103 42" stroke-width="4.5" />
        <path d="M94 38L103 44L108 34" stroke-width="4.5" />
      </template>

      <template v-if="type === 'spitzen'">
        <path d="M68 72L78 89" stroke-width="8.5" />
        <path d="M66 103L95 84Q101 79 98 72" stroke-width="5" />
        <path d="M89 62V36" stroke-width="6" />
        <path d="M79 45L89 34L99 45" stroke-width="6" />
      </template>

      <!-- Rear half of a saloon with the boot open and somebody sitting in it -->
      <template v-if="type === 'klappe' || type === 'verbot'">
        <path
          d="M41 86V69H67L79 51H130V86Z"
          :fill="type === 'verbot' ? 'var(--c-ink)' : '#fff'"
          stroke-width="4"
        />
        <path
          d="M82 66L88 57H108V66Z"
          :fill="type === 'verbot' ? '#fff' : 'var(--c-blue)'"
          stroke="none"
        />
        <circle
          cx="87"
          cy="87"
          r="11"
          :fill="type === 'verbot' ? 'var(--c-ink)' : '#fff'"
          :stroke="type === 'verbot' ? '#fff' : 'var(--c-blue)'"
          stroke-width="5"
        />
        <path d="M68 66L55 27" stroke-width="6" />
        <circle
          cx="40"
          cy="41"
          r="7"
          :fill="type === 'verbot' ? 'var(--c-ink)' : '#fff'"
          stroke="none"
        />
        <path d="M43 55V64H31" stroke-width="10" />
        <path d="M30 65V82" stroke-width="7" />
        <path v-if="type === 'klappe'" d="M20 90V38Q20 32 24 29" stroke-width="4.5" />
      </template>

      <template v-if="type === 'klappe'">
        <path d="M80 41Q79 26 69 18" stroke-width="4.5" />
        <path d="M79 17L67 16L68 28" stroke-width="4.5" />
      </template>
    </g>

    <template v-if="type === 'verbot'">
      <circle cx="60" cy="60" r="53" fill="none" stroke="var(--c-red)" stroke-width="12" />
      <path d="M22.5 22.5L97.5 97.5" stroke="var(--c-red)" stroke-width="11" />
    </template>
  </svg>
</template>

<style scoped>
.lift-sign {
  display: block;
  width: 100%;
  height: auto;
  clip-path: circle(49.6%); /* cuts the car off at the edge of the sign */
}
</style>
