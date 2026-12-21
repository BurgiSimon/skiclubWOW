import { Suspense, h } from 'vue'
import App from './App.vue'
import { createSite } from './app.js'

// Self-hosted fonts (no requests to Google): Archivo with width axis, Doto for the LED boards,
// Gochi Hand for everything written by hand.
import '@fontsource-variable/archivo/wdth.css'
import '@fontsource-variable/doto/wght.css'
import '@fontsource/gochi-hand/latin-400.css'
import './styles/main.css'

// `bun run build` prerenders the page into index.html; in dev #app is empty. There we wait for the
// lazy sections, mount everything in one go – as the browser finds it in production – and then go
// where the address points to.
const goToHash = () => document.getElementById(location.hash.slice(1))?.scrollIntoView()
const DevApp = import.meta.env.DEV && {
  render: () => h(Suspense, { onResolve: goToHash }, () => h(App)),
}

const element = document.getElementById('app')
const ssr = element.childElementCount > 0
createSite({ ssr, root: ssr ? App : DevApp || App }).mount(element)

// Smooth anchor scrolling only after load, so deep links (/#agenda) land instantly (see main.css)
const ready = () => requestAnimationFrame(() => document.documentElement.classList.add('is-ready'))
if (document.readyState === 'complete') ready()
else window.addEventListener('load', ready, { once: true })
