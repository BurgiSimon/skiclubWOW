<script setup>
// Messages hang below the header like the boards at a lift station. Up there they are out of the
// way of thumbs, of the snow at the bottom and of the phone's own controls.
import { useToast } from '@/composables/useUi.js'

const { toasts, dismiss } = useToast()
</script>

<template>
  <div class="toasts" role="status" aria-live="polite">
    <TransitionGroup name="toast">
      <div v-for="toast in toasts" :key="toast.id" class="toast">
        <span class="toast__icon" aria-hidden="true">{{ toast.icon }}</span>
        <p class="toast__text" :lang="toast.lang">{{ toast.message }}</p>
        <button type="button" class="toast__close" @click="dismiss(toast.id)">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M7 7l10 10M17 7 7 17" />
          </svg>
          <span class="visually-hidden">Meldung schliessen</span>
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toasts {
  position: fixed;
  top: calc(var(--header-h) + env(safe-area-inset-top, 0px));
  left: max(0.75rem, env(safe-area-inset-left));
  right: max(0.75rem, env(safe-area-inset-right));
  z-index: 70;
  display: grid;
  justify-items: center;
  pointer-events: none;
}

.toast {
  --hang: 0.8rem;
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  max-width: 31rem;
  margin-top: var(--hang);
  border-radius: var(--radius-sign);
  background: linear-gradient(#fff, #e9f0f8);
  color: var(--c-ink);
  box-shadow:
    inset 0 0 0 2px var(--c-ink),
    0 18px 34px -14px rgb(7 16 41 / 0.7);
  transform-origin: 50% calc(-1 * var(--hang));
  pointer-events: auto;
}

/* the two rods it hangs on */
.toast::before {
  content: '';
  position: absolute;
  inset: calc(-1 * var(--hang)) 1.5rem auto;
  height: var(--hang);
  border: solid var(--c-ink);
  border-width: 0 3px;
}

.toast__icon {
  align-self: stretch;
  display: grid;
  place-items: center;
  min-width: 3rem;
  border-radius: var(--radius-sign) 0 0 var(--radius-sign);
  background: var(--c-red);
  color: #fff;
  font-size: 1.25rem;
  line-height: 1;
}

.toast__text {
  padding: 0.7rem 0.2rem 0.7rem 0.95rem;
  font-size: 0.98rem;
  font-weight: 650;
  line-height: 1.3;
  text-wrap: balance;
}

.toast__close {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
}

.toast__close svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.6;
  stroke-linecap: round;
}

.toast__close:hover {
  color: var(--c-red);
}

.toast__close:focus-visible {
  outline-offset: -5px;
}

/* swings in, drops out */
.toast-enter-active {
  animation: toast-swing 0.9s var(--ease-out);
}

.toast-leave-active {
  position: absolute;
  transition:
    opacity 0.22s ease-in,
    translate 0.22s ease-in;
}

.toast-move {
  transition: transform 0.3s var(--ease-out);
}

.toast-leave-to {
  opacity: 0;
  translate: 0 -14px;
}

@keyframes toast-swing {
  from {
    opacity: 0;
    transform: perspective(700px) rotateX(-78deg);
  }

  35% {
    opacity: 1;
    transform: perspective(700px) rotateX(24deg);
  }

  62% {
    transform: perspective(700px) rotateX(-10deg);
  }

  82% {
    transform: perspective(700px) rotateX(4deg);
  }
}
</style>
