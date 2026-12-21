<script setup>
// Piste marker as on the slopes: a disc in the colour of the difficulty.
import { computed } from 'vue'
import { PISTES } from '@/data/events.js'

const props = defineProps({
  piste: { type: String, required: true },
  showLevel: { type: Boolean, default: true },
})

const info = computed(() => PISTES[props.piste])
</script>

<template>
  <span class="piste" :class="`piste--${piste}`">
    <span class="piste__disc" aria-hidden="true" />
    <span>
      <span class="visually-hidden">Schwierigkeitsgrad: </span>{{ info.label
      }}<template v-if="showLevel">, {{ info.level }}</template>
    </span>
  </span>
</template>

<style scoped>
.piste {
  --disc: var(--c-blue);
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.92rem;
  font-weight: 700;
  line-height: 1.2;
}

.piste--red {
  --disc: var(--c-red);
}

.piste--black {
  --disc: var(--c-black);
}

.piste__disc {
  flex: none;
  width: 1.05em;
  height: 1.05em;
  border: 2px solid #fff;
  border-radius: 50%;
  background: var(--disc);
  box-shadow: 0 0 0 1px rgb(11 24 56 / 0.35);
}

/* Skiroute: marked, but not groomed */
.piste--yellow .piste__disc {
  border-radius: 2px;
  background: var(--c-yellow);
  transform: rotate(45deg) scale(0.86);
}
</style>
