// What the build needs to know about the published site. Everything about the club itself comes from
// src/data – this is only the address and how the site presents itself to browsers and search engines.

/** The one place for the public address. Canonical, og:url, sitemap, calendar links … use it. */
export const SITE_URL = 'https://skiclubkestenholz.ch/'

export const TAGLINE = 'Mir fahre Ski. Meischtens.'

/** Top of the dawn sky in the hero, so the browser bar continues it. */
export const THEME_COLOR = '#10275a'

/** public/og-image.jpg – describe what is on it whenever the picture changes. */
export const OG_IMAGE = {
  file: 'og-image.jpg',
  width: 1200,
  height: 630,
  alt: '«Mir fahre Ski. meischtens.» vor einem verschneiten Berg im ersten Morgenlicht – Skiclub Kestenholz, skiclubkestenholz.ch',
}

/**
 * The day the site is built, as YYYY-MM-DD in Swiss time (the CI machine runs on UTC).
 * `BUILD_DATE=2027-03-07 bun run build` prerenders the page as of another day.
 */
export function buildDate(now = new Date()) {
  const forced = process.env.BUILD_DATE
  if (forced) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(forced)) throw new Error(`BUILD_DATE: «${forced}» is no date`)
    return forced
  }
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Europe/Zurich',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const pick = (type) => parts.find((part) => part.type === type).value
  return `${pick('year')}-${pick('month')}-${pick('day')}`
}
