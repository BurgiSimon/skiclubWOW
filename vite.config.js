import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import { imagetools } from 'vite-imagetools'

import { preload } from './build/preload.js'
import { prerender } from './build/prerender.js'
import { siteFiles } from './build/site-files.js'

// https://vite.dev/config/
export default defineConfig(({ command, isSsrBuild }) => ({
  // Relative base so the build works on GitHub Pages (https://<user>.github.io/<repo>/)
  // as well as on a custom domain, without hard-coding the repository name.
  base: './',

  plugins: [
    vue(),
    vueDevTools(),
    // Generates responsive AVIF/WebP variants at build time and strips EXIF/GPS metadata.
    imagetools(),
    siteFiles(),
    preload([
      // The font of the page: found only once the CSS is parsed, and a late swap would move the text.
      {
        test: /archivo-latin-wdth-normal-[\w-]+\.woff2$/,
        attrs: { as: 'font', type: 'font/woff2' },
      },
      // Nothing else on purpose. The 3D mountain (engine, skigebiet.bin) was tried: on a slow phone
      // it appears 0.5 s sooner, but text, font and hydration arrive 0.3–0.6 s later.
    ]),
    prerender(),
  ],

  experimental: {
    // Media in JS: './assets/…' relative to the page instead of `new URL(…, import.meta.url)`.
    // That is exactly what the prerendered HTML contains, so hydration finds the same URLs.
    renderBuiltUrl(filename, { hostType }) {
      if (hostType === 'js' && !/\.(js|css)$/.test(filename)) return `./${filename}`
    },
  },

  build: {
    // every browser that can run the site supports modulepreload or simply skips the hint
    modulePreload: { polyfill: false },
    // One file: a section is on the page long before its script is (see App.vue)
    cssCodeSplit: false,
  },

  define:
    command === 'build' && !isSsrBuild
      ? {
          // Only <script setup> here: leaves the Options API out of the bundle
          __VUE_OPTIONS_API__: 'false',
          // HYDRATION_CHECK=1 bun run build → the console lists hydration mismatches in detail
          __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: String(Boolean(process.env.HYDRATION_CHECK)),
        }
      : {},

  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
}))
