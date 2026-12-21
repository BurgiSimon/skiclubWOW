<script setup>
import { defineAsyncComponent, h, hydrateOnVisible } from 'vue'
import AltimeterRail from '@/components/AltimeterRail.vue'
import EasterEgg from '@/components/EasterEgg.vue'
import PisteTicker from '@/components/PisteTicker.vue'
import SiteHeader from '@/components/SiteHeader.vue'
import ToastHost from '@/components/ToastHost.vue'
import BootSymbol from '@/components/brand/BootSymbol.vue'
import HeroSection from '@/sections/HeroSection.vue'
import { useSnowCannon } from '@/composables/useUi.js'

// The prerendered page is complete without a script. So only the first screen starts right away;
// everything below is fetched after it and hydrated when it is one screen away. That way a phone
// never has to work through the whole page at once.
const lazy = (loader) =>
  defineAsyncComponent({ loader, hydrate: hydrateOnVisible({ rootMargin: '100%' }) })

const AboutSection = lazy(() => import('@/sections/AboutSection.vue'))
const EventsSection = lazy(() => import('@/sections/EventsSection.vue'))
const PowderDaySection = lazy(() => import('@/sections/PowderDaySection.vue'))
const FoundersSection = lazy(() => import('@/sections/FoundersSection.vue'))
const RaceSection = lazy(() => import('@/sections/RaceSection.vue'))
const JoinSection = lazy(() => import('@/sections/JoinSection.vue'))
const SiteFooter = lazy(() => import('@/components/SiteFooter.vue'))
// Both together: the very first click on a photo already needs the lightbox
const GalleryWithLightbox = lazy(async () => {
  const [gallery, lightbox] = await Promise.all([
    import('@/sections/GallerySection.vue'),
    import('@/components/LightboxDialog.vue'),
  ])
  return () => [h(gallery.default), h(lightbox.default)]
})

// only for people who switch the snow cannon on
const SnowOverlay = defineAsyncComponent(() => import('@/components/SnowOverlay.vue'))

const { snowing } = useSnowCannon()
</script>

<template>
  <BootSymbol />
  <a class="skip-link" href="#inhalt">Zum Inhalt springen</a>
  <SiteHeader />
  <AltimeterRail />

  <main id="inhalt" tabindex="-1">
    <!-- one descent, from the summit at dawn to the village at night -->
    <HeroSection />
    <PisteTicker />
    <AboutSection />
    <EventsSection />
    <PowderDaySection />
    <FoundersSection />
    <RaceSection />
    <GalleryWithLightbox />
    <JoinSection />
  </main>

  <SiteFooter />

  <Transition name="fade">
    <SnowOverlay v-if="snowing" />
  </Transition>
  <ToastHost />
  <EasterEgg />
</template>

<style>
.skip-link {
  position: fixed;
  top: 0.75rem;
  left: 0.75rem;
  z-index: 100;
  padding: 0.75rem 1.1rem;
  border-radius: var(--radius-sign);
  background: #fff;
  color: var(--c-ink);
  font-weight: 700;
  text-decoration: none;
  transform: translateY(-200%);
  transition: transform 0.2s;
}

.skip-link:focus {
  transform: none;
  outline-color: #fff;
}

main {
  overflow-x: clip;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.8s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
