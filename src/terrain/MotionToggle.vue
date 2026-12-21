<script setup>
// Stops the mountain: one choice for every canvas that shows it. The parent puts the button in a
// corner of its picture and leaves it out while there is nothing that moves.
import AppIcon from '@/components/AppIcon.vue'
import { useTerrainMotion } from '@/composables/useUi.js'

const { terrainPaused } = useTerrainMotion()
</script>

<template>
  <button type="button" class="motion" @click="terrainPaused = !terrainPaused">
    <span class="motion__key"><AppIcon :name="terrainPaused ? 'play' : 'pause'" /></span>
    <span class="motion__label">{{
      terrainPaused ? 'Bewegung starten' : 'Bewegung anhalten'
    }}</span>
  </button>
</template>

<style scoped>
/* A key like the one on the ticker board */
.motion {
  display: flex;
  align-items: center;
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
}

.motion__key {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  margin: 4px;
  border-radius: var(--radius-sign);
  background: linear-gradient(#2b313a, #181c22);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.22),
    0 2px 0 #06080b;
  color: var(--c-led);
}

.motion:hover .motion__key {
  background: linear-gradient(#3a424d, #21262e);
}

.motion:active .motion__key {
  translate: 0 1px;
}

/* on a phone the picture is small and the key lies on it */
@media (max-width: 767px) {
  .motion__key {
    width: 32px;
    height: 32px;
    margin: 6px;
    background: rgb(11 16 32 / 0.55);
    box-shadow: none;
    color: #fff;
  }
}

/* A sign with the words comes out for the mouse and the keyboard */
.motion__label {
  position: absolute;
  right: 100%;
  padding: 0.35rem 0.6rem;
  border-radius: 2px;
  background: var(--c-ink);
  color: #fff;
  font-size: 0.85rem;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.2s;
}

.motion:focus-visible .motion__label {
  opacity: 1;
}

@media (hover: hover) {
  .motion:hover .motion__label {
    opacity: 1;
  }
}

/* nothing moves on its own then */
@media print, (prefers-reduced-motion: reduce) {
  .motion {
    display: none;
  }
}

@media (forced-colors: active) {
  .motion__key {
    border: 1px solid ButtonText;
  }
}
</style>
