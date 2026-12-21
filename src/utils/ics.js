// Minimal iCalendar (RFC 5545) export for all-day events – no dependencies.
// Used in the browser and at build time (agenda.ics, see build/site-files.js).

import { parsePlace } from './place.js'

const encoder = new TextEncoder()

function escapeText(value) {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
}

/** Lines longer than 75 octets must be folded (CRLF + space). */
function fold(line) {
  const parts = []
  let current = ''
  let size = 0
  let limit = 75
  for (const char of line) {
    const bytes = encoder.encode(char).length
    if (size + bytes > limit) {
      parts.push(current)
      current = ''
      size = 0
      limit = 74
    }
    current += char
    size += bytes
  }
  parts.push(current)
  return parts.join('\r\n ')
}

function compactDate(iso, addDays = 0) {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + addDays))
  return date.toISOString().slice(0, 10).replace(/-/g, '')
}

function timestamp(date) {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
}

function eventLines(event, page, stamp) {
  const url = page ? `${page}#anlass-${event.id}` : '' // the event's day pass in the agenda
  // calendar apps open LOCATION in a map, «Ort folgt» is only something to read
  const place = parsePlace(event.location)
  const description = [
    event.description,
    !place && event.location,
    event.facts?.map(([term, value]) => `${term}: ${value}`).join('\n'),
    url,
  ]
    .filter(Boolean)
    .join('\n\n')

  // everybody can subscribe to the feed, so internal events have to say what they are
  const title = event.public ? event.title : `${event.title} (nur Mitglieder)`

  return [
    'BEGIN:VEVENT',
    `UID:${event.id}@skiclub-kestenholz`,
    `DTSTAMP:${timestamp(stamp)}`,
    `DTSTART;VALUE=DATE:${compactDate(event.date)}`,
    `DTEND;VALUE=DATE:${compactDate(event.date, 1)}`,
    `SUMMARY:${escapeText(`${title} – Skiclub Kestenholz`)}`,
    place ? `LOCATION:${escapeText(event.location)}` : null,
    `DESCRIPTION:${escapeText(description)}`,
    url ? `URL:${url}` : null,
    // an all-day event is a reminder, it should not mark the whole day as busy
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
  ].filter(Boolean)
}

/** Extra headers for the subscribed calendar: how often to look for new dates, name and colour. */
const FEED_HEADERS = [
  'NAME:Skiclub Kestenholz',
  'REFRESH-INTERVAL;VALUE=DURATION:P1D',
  'X-PUBLISHED-TTL:P1D',
  'COLOR:crimson',
  'X-APPLE-CALENDAR-COLOR:#E1231A',
]

/**
 * Calendar file as text.
 * @param {object[]} events entries of src/data/events.js
 * @param {string} page address of the site, the entries link to their day pass there
 * @param {{ stamp?: Date, feed?: boolean }} [options] `stamp`: when the data last changed;
 *   `feed`: file is meant to be subscribed to
 */
export function buildCalendar(events, page = '', { stamp = new Date(), feed = false } = {}) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Skiclub Kestenholz//Agenda//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Skiclub Kestenholz',
    ...(feed ? FEED_HEADERS : []),
    ...events.flatMap((event) => eventLines(event, page, stamp)),
    'END:VCALENDAR',
  ]
  return lines.map(fold).join('\r\n') + '\r\n'
}

/** The page's own address without query string and hash: no ?heute= demo date, no tracking. */
const pageUrl = () => window.location.origin + window.location.pathname

/**
 * Links for subscribing to agenda.ics, so new dates turn up in the calendar by themselves
 * (browser only – use in onMounted or handlers):
 * - `webcal` opens the calendar app (iPhone, Mac, Outlook)
 * - `google` adds it to Google Calendar in the browser
 * - `https`  plain address, for copying
 */
export function calendarSubscription() {
  const https = new URL('agenda.ics', pageUrl()).href
  const webcal = https.replace(/^https?:/, 'webcal:')
  return {
    webcal,
    https,
    // Google wants the webcal: form here – it silently ignores https: addresses
    google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`,
  }
}

/**
 * iPhones and in-app browsers (Instagram!) do nothing useful with a file made in the browser: at
 * best it disappears in «Downloads». Given a real .ics address, iOS offers to add the event.
 */
function needsRealFile() {
  const { userAgent, platform, maxTouchPoints } = navigator
  const ios = /iP(hone|ad|od)/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1)
  return ios || /Instagram|FBAN|FBAV|; wv\)/.test(userAgent)
}

/**
 * Saves the events as a calendar file and returns true – or, where that does not work, opens the
 * real file (iOS: straight into the calendar) and returns false.
 */
export function downloadCalendar(events, filename) {
  if (needsRealFile()) {
    const file = events.length === 1 ? `agenda/${events[0].id}.ics` : 'agenda.ics'
    window.location.assign(new URL(file, pageUrl()))
    return false
  }

  const blob = new Blob([buildCalendar(events, pageUrl())], { type: 'text/calendar;charset=utf-8' })
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = href
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
  return true
}
