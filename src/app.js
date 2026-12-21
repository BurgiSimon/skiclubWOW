import { createApp, createSSRApp } from 'vue'
import App from './App.vue'
import { vReveal } from './directives/reveal.js'

/** The site as a Vue app. `ssr` for prerendering and for hydrating prerendered HTML. */
export function createSite({ ssr = false, root = App } = {}) {
  return (ssr ? createSSRApp : createApp)(root).directive('reveal', vReveal)
}
