import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import { imagetools } from 'vite-imagetools'

// The page renders client-side, so the browser would only discover Archivo once main.js runs and
// the hero headline would reflow when it swaps in. Preloading the one file it needs avoids that.
function preloadArchivo() {
  return {
    name: 'preload-archivo',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, { bundle }) {
        const file = Object.keys(bundle ?? {}).find((f) =>
          /archivo-latin-wdth-normal-[\w-]+\.woff2$/.test(f),
        )
        if (!file) return []
        return [
          {
            tag: 'link',
            attrs: {
              rel: 'preload',
              href: `./${file}`,
              as: 'font',
              type: 'font/woff2',
              crossorigin: '',
            },
            injectTo: 'head',
          },
        ]
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Relative base so the build works on GitHub Pages (https://<user>.github.io/<repo>/)
  // as well as on a custom domain, without hard-coding the repository name.
  base: './',
  plugins: [
    vue(),
    vueDevTools(),
    // Generates responsive AVIF/WebP variants at build time and strips EXIF/GPS metadata.
    imagetools(),
    preloadArchivo(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
