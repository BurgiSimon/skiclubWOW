<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import BootIcon from './brand/BootIcon.vue'
import BrandWordmark from './brand/BrandWordmark.vue'
import AppIcon from './AppIcon.vue'
import { club, instagramUrl, navLinks } from '@/data/club.js'
import { altitudeAt, useDescent } from '@/composables/useDescent.js'
import { useSnowCannon, useTerrainMotion, useToast } from '@/composables/useUi.js'
import { useReducedMotion } from '@/composables/useReducedMotion.js'
import { lit } from '@/utils/led.js'

// The red CTA already covers «Mitmachen» on desktop
const desktopLinks = navLinks.filter((link) => link.id !== 'mitmachen')

// Same query as the burger breakpoint in the styles below – keep both in sync
const MOBILE_NAV_QUERY = '(max-width: 63.9375em)'

const activeId = ref('')
const menuOpen = ref(false)
const menuRef = ref(null)
const toggleRef = ref(null)

const { snowing } = useSnowCannon()
const { coverTerrain } = useTerrainMotion()
const { show } = useToast()
const reducedMotion = useReducedMotion()
const { progress, scrolled, styleProgress } = useDescent()
const metres = computed(() => altitudeAt(progress.value))

let spy = null
let mobileNav = null
let closingViaLink = false

function onKeydown(event) {
  if (event.key === 'Escape' && menuOpen.value) menuOpen.value = false
}

function closeFromLink() {
  closingViaLink = true
  menuOpen.value = false
}

// Brand and CTA stay clickable above the open menu, so they close it like a menu link
function closeMenu() {
  if (menuOpen.value) closeFromLink()
}

// Growing past the burger breakpoint hides the toggle – don't leave the menu open behind it
function onBreakpoint(event) {
  if (!event.matches) closeMenu()
}

// While the fullscreen menu is open, the page behind it is out of reach for keyboard and
// screen readers. The header stays reachable so the toggle can close the menu.
function setPageInert(inert) {
  for (const el of document.querySelectorAll('main, footer, .skip-link')) el.inert = inert
}

function toggleSnow() {
  // Switching the snow off always works; only switching it on needs motion
  if (reducedMotion.value && !snowing.value) {
    show('Schnee gibt’s nur mit Bewegung – und dein Gerät wünscht sich weniger davon.', {
      icon: '🙈',
    })
    return
  }
  snowing.value = !snowing.value
  show(
    snowing.value
      ? 'Schneekanone läuft. Chestehouz sagt merci!'
      : 'Schneekanone aus. Zurück zum Gäu-Grün.',
    { icon: snowing.value ? '❄' : '🌱' },
  )
}

watch(menuOpen, async (open) => {
  document.documentElement.classList.toggle('is-menu-open', open)
  coverTerrain('menu', open)
  // `inert` restyles every element of the page, so the menu gets painted first. A menu link needs
  // its target back at once.
  if (closingViaLink) setPageInert(false)
  else requestAnimationFrame(() => setTimeout(() => setPageInert(menuOpen.value)))
  if (open) {
    await nextTick()
    menuRef.value?.querySelector('a')?.focus()
  } else if (!closingViaLink) {
    toggleRef.value?.focus()
  }
  closingViaLink = false
})

watch(reducedMotion, (reduced) => {
  if (reduced) snowing.value = false
})

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
  mobileNav = window.matchMedia(MOBILE_NAV_QUERY)
  mobileNav.addEventListener('change', onBreakpoint)

  spy = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) if (entry.isIntersecting) activeId.value = entry.target.id
    },
    { rootMargin: '-45% 0px -50% 0px' },
  )
  document.querySelectorAll('main section[id]').forEach((section) => spy.observe(section))
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown)
  mobileNav?.removeEventListener('change', onBreakpoint)
  spy?.disconnect()
  document.documentElement.classList.remove('is-menu-open')
  setPageInert(false)
  coverTerrain('menu', false)
})
</script>

<template>
  <header
    class="header"
    :class="{ 'is-scrolled': scrolled || menuOpen, 'show-progress': scrolled && !menuOpen }"
  >
    <div class="header__inner container">
      <a
        class="header__brand"
        href="#start"
        aria-label="Skiclub Kestenholz – zum Seitenanfang"
        @click="closeMenu"
      >
        <BootIcon class="header__boot" />
        <BrandWordmark class="header__wordmark" aria-hidden="true" />
      </a>

      <!-- Where we are on the way down. Decorative: it only restates the scroll position. -->
      <p class="header__alti led led-board" aria-hidden="true">{{ lit(metres) }} m</p>

      <nav class="header__nav" aria-label="Hauptnavigation">
        <ul role="list">
          <li v-for="link in desktopLinks" :key="link.id">
            <a
              :href="`#${link.id}`"
              :class="{ 'is-active': activeId === link.id }"
              :aria-current="activeId === link.id ? 'location' : undefined"
              >{{ link.label }}</a
            >
          </li>
        </ul>
      </nav>

      <div class="header__actions">
        <button
          type="button"
          class="icon-btn snow-toggle"
          :class="{ 'is-on': snowing }"
          :aria-pressed="snowing ? 'true' : 'false'"
          :title="snowing ? 'Schneekanone ausschalten' : 'Schneekanone einschalten'"
          @click="toggleSnow"
        >
          <AppIcon name="snowflake" />
          <span class="visually-hidden">Schneekanone</span>
        </button>
        <a
          v-if="instagramUrl"
          class="icon-btn header__insta"
          :href="instagramUrl"
          target="_blank"
          rel="noopener"
          :title="`Instagram @${club.contact.instagram}`"
        >
          <AppIcon name="instagram" />
          <span class="visually-hidden">
            Instagram @{{ club.contact.instagram }} (öffnet in neuem Tab)
          </span>
        </a>
        <a class="btn btn--red btn--sm btn--arrow header__cta" href="#mitmachen" @click="closeMenu"
          >Mitmachen</a
        >
        <button
          ref="toggleRef"
          type="button"
          class="icon-btn menu-toggle"
          :class="{ 'is-open': menuOpen }"
          :aria-expanded="menuOpen ? 'true' : 'false'"
          aria-controls="mobile-menu"
          @click="menuOpen = !menuOpen"
        >
          <span class="menu-toggle__bars" aria-hidden="true" />
          <span class="visually-hidden">{{ menuOpen ? 'Menü schliessen' : 'Menü öffnen' }}</span>
        </button>
      </div>
    </div>

    <div class="header__progress" :style="{ '--p': styleProgress }" aria-hidden="true">
      <span class="header__progress-bar" />
      <span class="header__skier">
        <BootIcon />
        <svg viewBox="0 0 40 6" class="header__ski"><path d="M2 3h31c3 0 4-1 5-2" /></svg>
      </span>
    </div>
  </header>

  <Teleport to="body">
    <Transition name="menu">
      <nav v-if="menuOpen" id="mobile-menu" ref="menuRef" class="mobile-menu" aria-label="Menü">
        <div>
          <ol role="list" class="mobile-menu__list">
            <li v-for="(link, index) in navLinks" :key="link.id" :style="{ '--i': index }">
              <a :href="`#${link.id}`" @click="closeFromLink">
                {{ link.label }}
              </a>
            </li>
          </ol>
        </div>
        <div class="mobile-menu__foot">
          <a
            v-if="instagramUrl"
            class="mobile-menu__insta"
            :href="instagramUrl"
            target="_blank"
            rel="noopener"
          >
            <AppIcon name="instagram" />
            <span>
              @{{ club.contact.instagram }}
              <span class="visually-hidden">(öffnet in neuem Tab)</span>
            </span>
          </a>
          <p class="mobile-menu__claim hand" lang="gsw">Mer gseh üs uf de Pischte!</p>
        </div>
      </nav>
    </Transition>
  </Teleport>
</template>

<style scoped>
.header {
  position: fixed;
  inset: 0 0 auto;
  z-index: 50;
  height: var(--header-h);
  color: #fff;
  transition: background-color 0.35s ease;
}

.header.is-scrolled {
  background: var(--c-ink);
}

.header :focus-visible {
  outline-color: #fff;
}

.header__inner {
  height: 100%;
  display: flex;
  align-items: center;
  gap: 1.25rem;
}

.header__brand {
  display: inline-flex;
  align-items: center;
  gap: 0.7rem;
  min-height: 44px;
  text-decoration: none;
  color: #fff;
}

.header__boot {
  font-size: 30px;
  transition: transform 0.4s var(--ease-spring);
}

.header__brand:hover .header__boot {
  transform: rotate(-12deg) translateY(-2px);
}

.header__wordmark {
  height: 15px;
}

.header__alti {
  min-width: calc(6ch + 1.2rem);
  padding: 0.3rem 0.6rem 0.25rem;
  font-size: 0.98rem;
  text-align: right;
  white-space: nowrap;
}

.header__nav {
  --pad: 0.7rem;
  margin-left: auto;
}

.header__nav ul {
  display: flex;
  gap: 0.15rem;
  margin: 0;
}

.header__nav a {
  position: relative;
  display: block;
  padding: 0.65rem var(--pad);
  font-size: 0.95rem;
  font-weight: 650;
  white-space: nowrap;
  text-decoration: none;
}

.header__nav a::after {
  content: '';
  position: absolute;
  inset: auto var(--pad) 0.35rem;
  height: 3px;
  background: var(--c-red);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 0.35s var(--ease-out);
}

.header__nav a:hover::after,
.header__nav a.is-active::after {
  transform: none;
}

.header__actions {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.header__cta {
  margin-left: 0.4rem;
}

.icon-btn {
  display: inline-grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: var(--radius-sign);
  background: transparent;
  color: #fff;
  transition: background-color 0.2s;
}

.icon-btn:hover {
  background: rgb(255 255 255 / 0.14);
}

.snow-toggle .app-icon,
.header__insta .app-icon {
  width: 22px;
  height: 22px;
  transition: transform 0.6s var(--ease-out);
}

.header__insta:hover .app-icon {
  transform: rotate(-8deg) scale(1.08);
}

.snow-toggle:hover .app-icon {
  transform: rotate(60deg);
}

.snow-toggle.is-on {
  background: #fff;
  color: var(--c-ink);
}

.snow-toggle.is-on .app-icon {
  animation: spin 6s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.menu-toggle {
  display: none;
}

.menu-toggle__bars,
.menu-toggle__bars::before,
.menu-toggle__bars::after {
  display: block;
  width: 24px;
  height: 3px;
  background: currentColor;
  transition: transform 0.3s var(--ease-out);
}

.menu-toggle__bars {
  position: relative;
}

.menu-toggle__bars::before,
.menu-toggle__bars::after {
  content: '';
  position: absolute;
  left: 0;
}

.menu-toggle__bars::before {
  transform: translateY(-8px);
}

.menu-toggle__bars::after {
  transform: translateY(8px);
}

.menu-toggle.is-open .menu-toggle__bars {
  background: transparent;
}

.menu-toggle.is-open .menu-toggle__bars::before {
  transform: rotate(45deg);
}

.menu-toggle.is-open .menu-toggle__bars::after {
  transform: rotate(-45deg);
}

/* Where the nav is hidden, the boot skis along the header's edge instead */
.header__progress {
  display: none;
  position: absolute;
  inset: auto 0 0;
  height: 3px;
  opacity: 0;
  transition: opacity 0.3s;
}

.header.show-progress .header__progress {
  opacity: 1;
}

.header__progress-bar {
  position: absolute;
  inset: 0;
  background: var(--c-red);
  transform-origin: left center;
  transform: scaleX(var(--p));
}

/* As wide as the header, so that it moves in percent. 20px = ski width: the bar's tip stays under
   the skier, and at 100% it ends flush right */
.header__skier {
  position: absolute;
  inset: auto 0 2px;
  transform: translateX(calc(var(--p) * (100% - 20px)));
  color: #fff;
  font-size: 13px;
}

@supports (animation-timeline: scroll()) {
  .header__progress-bar,
  .header__skier {
    animation: descent-bar linear both;
    animation-timeline: scroll(root);
  }

  .header__skier {
    animation-name: descent-skier;
  }
}

@keyframes descent-bar {
  from {
    transform: scaleX(0);
  }

  to {
    transform: none;
  }
}

@keyframes descent-skier {
  from {
    transform: none;
  }

  to {
    transform: translateX(calc(100% - 20px));
  }
}

.header__skier .boot-icon {
  margin-left: 2px;
}

.header__ski {
  display: block;
  width: 20px;
  height: 4px;
  margin-top: -1px;
  fill: none;
  stroke: var(--c-red);
  stroke-width: 3;
  stroke-linecap: round;
}

/* Breakpoints in em follow the browser's default font size (63.9375em = 1023px at 16px) */
@media (max-width: 75em) {
  .header__nav {
    --pad: 0.55rem;
  }
}

@media (min-width: 64em) and (max-width: 69.9375em) {
  .header__alti {
    display: none;
  }
}

@media (max-width: 63.9375em) {
  .header__nav {
    display: none;
  }

  .header__actions {
    margin-left: auto;
  }

  .header__progress {
    display: block;
  }

  .menu-toggle {
    display: inline-grid;
  }
}

/* Room for one of the two: the name at the top of the page, the altitude on the way down */
@media (max-width: 40em) {
  .header__cta {
    display: none;
  }

  .header__wordmark {
    height: 13px;
  }

  .header__alti {
    position: absolute;
    left: calc(var(--gutter) + 30px + 0.6rem);
    opacity: 0;
  }

  .header__wordmark,
  .header__alti {
    transition: opacity 0.25s ease;
  }

  .header.show-progress .header__alti {
    opacity: 1;
  }

  .header.show-progress .header__wordmark {
    opacity: 0;
  }
}

@media (forced-colors: active) {
  .menu-toggle__bars,
  .menu-toggle__bars::before,
  .menu-toggle__bars::after,
  .header__nav a::after {
    forced-color-adjust: none;
    background: ButtonText;
  }
}

/* Mobile menu (teleported to <body>) */
.mobile-menu {
  position: fixed;
  inset: 0;
  z-index: 45;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 1.5rem;
  padding: calc(var(--header-h) + 2rem) var(--gutter) 2.5rem;
  background: linear-gradient(var(--c-night), var(--c-deep) 70%, #a35f6b 130%) var(--c-night);
  color: #fff;
  overflow-y: auto;
}

.mobile-menu__list a {
  display: block;
  padding: 0.3rem 0;
  font-size: clamp(2.1rem, 11vw, 4.2rem);
  font-size: min(clamp(2.1rem, 11vw, 4.2rem), 8.2svh);
  font-stretch: 125%;
  font-weight: 900;
  line-height: 1.02;
  letter-spacing: -0.035em;
  text-decoration: none;
}

.mobile-menu__list a:hover {
  color: var(--c-glow);
}

.mobile-menu__list li {
  animation: menu-item 0.5s var(--ease-out) both;
  animation-delay: calc(60ms + var(--i) * 40ms);
}

@media (max-width: 22em) {
  .header__insta {
    display: none;
  }
}

.mobile-menu__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.mobile-menu__insta {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 44px;
  font-weight: 700;
}

.mobile-menu__claim {
  font-size: 1.5rem;
  color: var(--c-glow);
  transform: rotate(-3deg);
}

/* Landscape phones: less air so all links fit above the fold */
@media (max-height: 37.5em) {
  .mobile-menu {
    padding-top: calc(var(--header-h) + 0.75rem);
    padding-bottom: 1.25rem;
  }
}

@keyframes menu-item {
  from {
    opacity: 0;
    transform: translateY(24px);
  }
}

.menu-enter-active,
.menu-leave-active {
  transition: opacity 0.25s ease;
}

.menu-enter-from,
.menu-leave-to {
  opacity: 0;
}
</style>

<style>
html.is-menu-open {
  overflow: hidden;
}
</style>
