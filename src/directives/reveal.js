// v-reveal: slides an element in once it scrolls into view. Styles live in styles/main.css.
//   <div v-reveal>            plain
//   <div v-reveal="120">      with a delay in ms
//   <h2 v-reveal:title>       headline: widens from narrow to its full width
//
// The prerendered HTML carries nothing of this, so without JavaScript everything is visible.
// Elements that are already on screen when the app starts are left alone (no flash).

let observer = null

function getObserver() {
  if (observer) return observer
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('is-revealed')
        observer.unobserve(entry.target)
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0 },
  )
  return observer
}

export const vReveal = {
  mounted(el, binding) {
    if (!('IntersectionObserver' in window)) return
    const { top, bottom } = el.getBoundingClientRect()
    if (top < window.innerHeight && bottom > 0) return
    el.setAttribute('data-reveal', binding.arg ?? '')
    if (typeof binding.value === 'number') {
      el.style.setProperty('--reveal-delay', `${binding.value}ms`)
    }
    getObserver().observe(el)
  },
  unmounted(el) {
    observer?.unobserve(el)
  },
  // nothing to add on the server
  getSSRProps: () => ({}),
}
