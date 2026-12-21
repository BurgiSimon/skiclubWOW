import { afterEach, describe, expect, mock, test } from 'bun:test'
import { parseCalendar } from '../scripts/parse-ics.mjs'
import { events } from '../src/data/events.js'
import { buildCalendar, calendarSubscription, downloadCalendar } from '../src/utils/ics.js'

const event = {
  id: 'test',
  title: 'Fondue, Raclette; und \\ mehr',
  date: '2026-12-31',
  public: true,
  location: 'Pöstli, Kappel',
  description: 'Zeile eins\nZeile zwei',
  facts: [['Anreise', 'zu Fuss, heim auf Ski']],
}
const URL_ = 'https://example.org/'

describe('buildCalendar', () => {
  test('all-day event ends on the next day, also at the end of the year', () => {
    const [entry] = parseCalendar(buildCalendar([event], URL_)).events
    expect(entry.DTSTART).toBe('20261231')
    expect(entry.DTEND).toBe('20270101')
  })

  test('text survives escaping', () => {
    const raw = buildCalendar([event], URL_)
    expect(raw).toContain('SUMMARY:Fondue\\, Raclette\\; und \\\\ mehr – Skiclub Kestenholz')
    const [entry] = parseCalendar(raw).events
    expect(entry.SUMMARY).toBe(`${event.title} – Skiclub Kestenholz`)
    expect(entry.LOCATION).toBe(event.location)
    expect(entry.DESCRIPTION).toBe(
      `Zeile eins\nZeile zwei\n\nAnreise: zu Fuss, heim auf Ski\n\n${URL_}#anlass-test`,
    )
  })

  test('folds long lines at 75 octets without cutting through a character', () => {
    const description = 'ä🎿ü–'.repeat(60)
    const raw = buildCalendar([{ ...event, description, facts: undefined }])
    // the parser rejects longer lines; a cut character would come back as U+FFFD
    expect(parseCalendar(raw).events[0].DESCRIPTION).toBe(description)
    const bytes = new TextEncoder().encode(raw)
    expect(new TextDecoder('utf-8', { fatal: true }).decode(bytes)).toBe(raw)
  })

  test('leaves out what an event does not have', () => {
    const [entry] = parseCalendar(
      buildCalendar([{ id: 'x', title: 'X', date: '2027-01-01', description: 'Y' }]),
    ).events
    expect(entry).not.toHaveProperty('LOCATION')
    expect(entry).not.toHaveProperty('URL')
  })

  test('a placeholder is no address: it goes into the description', () => {
    const [entry] = parseCalendar(buildCalendar([{ ...event, location: 'Ort folgt' }])).events
    expect(entry).not.toHaveProperty('LOCATION')
    expect(entry.DESCRIPTION).toStartWith('Zeile eins\nZeile zwei\n\nOrt folgt\n\n')
  })

  test('internal events say so in the title', () => {
    const titles = parseCalendar(buildCalendar(events, URL_)).events.map((entry) => entry.SUMMARY)
    expect(titles.map((title) => title.includes('(nur Mitglieder)'))).toEqual(
      events.map((entry) => !entry.public),
    )
  })

  test('same data and stamp → same file, so subscribers see no phantom changes', () => {
    const stamp = new Date('2026-10-01T08:00:00.123Z')
    const feed = buildCalendar(events, URL_, { stamp, feed: true })
    expect(buildCalendar(events, URL_, { stamp, feed: true })).toBe(feed)
    expect(parseCalendar(feed).events[0].DTSTAMP).toBe('20261001T080000Z')
  })

  test('the feed asks calendar apps to look again every day, a download does not', () => {
    const headers = (options) => parseCalendar(buildCalendar(events, URL_, options)).headers
    expect(headers({ feed: true })).toMatchObject({
      'REFRESH-INTERVAL': 'P1D',
      'X-PUBLISHED-TTL': 'P1D',
      'X-WR-CALNAME': 'Skiclub Kestenholz',
    })
    expect(headers()).not.toHaveProperty('REFRESH-INTERVAL')
  })

  test('no alarms: nobody asked for a beep', () => {
    expect(buildCalendar(events, URL_, { feed: true })).not.toContain('VALARM')
  })

  test('the agenda: one entry per event with unique ids', () => {
    const uids = parseCalendar(buildCalendar(events, URL_)).events.map((entry) => entry.UID)
    expect(uids).toHaveLength(events.length)
    expect(new Set(uids).size).toBe(uids.length)
  })
})

describe('in the browser', () => {
  const real = { window: globalThis.window, navigator: globalThis.navigator }
  afterEach(() => {
    globalThis.window = real.window
    Object.defineProperty(globalThis, 'navigator', { value: real.navigator, configurable: true })
  })

  function browser(address, navigator = {}) {
    const { origin, pathname } = new URL(address)
    const assign = mock()
    globalThis.window = { location: { origin, pathname, assign } }
    Object.defineProperty(globalThis, 'navigator', {
      value: { userAgent: '', platform: '', maxTouchPoints: 0, ...navigator },
      configurable: true,
    })
    return assign
  }

  test('calendarSubscription points to agenda.ics next to the page', () => {
    browser('https://skiclubkestenholz.ch/?heute=2027-03-07#agenda')
    expect(calendarSubscription()).toEqual({
      https: 'https://skiclubkestenholz.ch/agenda.ics',
      webcal: 'webcal://skiclubkestenholz.ch/agenda.ics',
      google:
        'https://calendar.google.com/calendar/r?cid=webcal%3A%2F%2Fskiclubkestenholz.ch%2Fagenda.ics',
    })
  })

  test('calendarSubscription works on a sub-path', () => {
    browser('https://burgisimon.github.io/skiclubWOW/index.html')
    expect(calendarSubscription().https).toBe('https://burgisimon.github.io/skiclubWOW/agenda.ics')
  })

  test.each([
    ['iPhone', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' }],
    ['iPad pretending to be a Mac', { platform: 'MacIntel', maxTouchPoints: 5 }],
    ['Instagram on Android', { userAgent: 'Mozilla/5.0 (Linux; Android 15; wv) Instagram 350' }],
  ])('%s gets the real .ics file', (_name, navigator) => {
    const assign = browser('https://skiclubkestenholz.ch/', navigator)
    expect(downloadCalendar([events[1]], 'x.ics')).toBeFalse()
    expect(downloadCalendar(events, 'y.ics')).toBeFalse()
    expect(assign.mock.calls.map(([url]) => String(url))).toEqual([
      `https://skiclubkestenholz.ch/agenda/${events[1].id}.ics`,
      'https://skiclubkestenholz.ch/agenda.ics',
    ])
  })
})
