// Event dates are plain calendar dates (YYYY-MM-DD). They are handled in UTC so that no
// timezone can shift them by a day. Names are spelled out here instead of using Intl: the page is
// prerendered, and Node and the browser must come up with exactly the same text.

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'Aug',
  'Sept',
  'Okt',
  'Nov',
  'Dez',
]

const MONTHS = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
]
const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag']

export function parseISODate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

/** Local calendar date of `now` as YYYY-MM-DD. */
export function toISODate(now) {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function dateParts(iso) {
  const date = parseISODate(iso)
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth()
  const day = String(date.getUTCDate()).padStart(2, '0')
  const weekday = WEEKDAYS[date.getUTCDay()]
  return {
    day,
    month: MONTHS_SHORT[month],
    year,
    weekday: weekday.slice(0, 2),
    long: `${weekday}, ${date.getUTCDate()}. ${MONTHS[month]} ${year}`,
    numeric: `${day}.${String(month + 1).padStart(2, '0')}.${year}`,
  }
}

/** Whole days from today (local) until the given ISO date. Negative = in the past. */
export function daysUntil(iso, now) {
  const today = parseISODate(toISODate(now))
  return Math.round((parseISODate(iso) - today) / 86_400_000)
}

export function countdownLabel(days) {
  if (days < 0) return 'Vorbei'
  if (days === 0) return 'Heute!'
  if (days === 1) return 'Morgen!'
  return `Noch ${days} Tage`
}

/** Splits events into upcoming (sorted) and past, relative to `now`. */
export function splitByDate(list, now) {
  const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date))
  return {
    upcoming: sorted.filter((e) => daysUntil(e.date, now) >= 0),
    past: sorted.filter((e) => daysUntil(e.date, now) < 0),
  }
}
