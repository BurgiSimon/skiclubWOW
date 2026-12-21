import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { chronicle, club, contactLink, instagramUrl, navLinks } from '../src/data/club.js'
import { PISTES, events, pendingEvents } from '../src/data/events.js'
import { GALLERY_FILTERS, gallery, photo } from '../src/data/photos.js'
import { parseISODate } from '../src/utils/date.js'

const duplicates = (list) => list.filter((item, i) => list.indexOf(item) !== i)
const all = [...events, ...pendingEvents]

describe('agenda (src/data/events.js)', () => {
  test('ids are unique and work in URLs and file names', () => {
    const ids = all.map((event) => event.id)
    expect(duplicates(ids)).toEqual([])
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/)
  })

  test.each(events.map((event) => [event.id, event]))('%s has a real date', (_id, event) => {
    expect(event.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    // 2027-02-30 would silently become 2 March
    expect(parseISODate(event.date).toISOString().slice(0, 10)).toBe(event.date)
  })

  test.each(all.map((event) => [event.id, event]))('%s is complete', (_id, event) => {
    expect(Object.keys(PISTES)).toContain(event.piste)
    for (const field of ['title', 'location', 'pisteNote', 'description']) {
      expect(event[field]?.trim()).toBeTruthy()
    }
    expect(event.public).toBeBoolean()
    for (const fact of event.facts ?? []) expect(fact).toHaveLength(2)
  })

  test('events without a date say when, at most one event is featured', () => {
    for (const event of pendingEvents) expect(event.when).toBeTruthy()
    expect(events.filter((event) => event.featured).length).toBeLessThanOrEqual(1)
  })
})

describe('gallery (src/data/photos.js)', () => {
  test('every photo exists, once, with a category, an alt text and a caption', () => {
    expect(gallery.length).toBeGreaterThan(0)
    expect(duplicates(gallery.map((item) => item.file))).toEqual([])
    const categories = GALLERY_FILTERS.map((filter) => filter.id)
    for (const item of gallery) {
      expect(item.picture.img.src).toBe(`${item.file}.jpg`)
      expect(categories).toContain(item.category)
      expect(item.alt.length).toBeGreaterThan(10)
      expect(item.caption.length).toBeGreaterThan(3)
    }
  })

  test('no filter leads to an empty gallery', () => {
    for (const { id } of GALLERY_FILTERS.filter((filter) => filter.id !== 'alle')) {
      expect(gallery.some((item) => item.category === id)).toBeTrue()
    }
  })

  test('a typo in a file name is reported', () => {
    expect(() => photo('gibts-nicht')).toThrow('gibts-nicht.jpg')
  })
})

describe('club (src/data/club.js)', () => {
  test('the club did not shrink below its founders', () => {
    expect(club.members).toBeGreaterThanOrEqual(club.founders)
  })

  test('navigation ids are unique', () => {
    expect(duplicates(navLinks.map((link) => link.id))).toEqual([])
  })

  test('dates in the chronicle are real and in the year they stand under', () => {
    for (const { year, date } of chronicle.filter((entry) => entry.date)) {
      expect(parseISODate(date).toISOString().slice(0, 10)).toBe(date)
      expect(year).toContain(date.slice(0, 4))
    }
  })

  test('contact buttons always lead somewhere', () => {
    const { href, kind } = contactLink('Hallo & grüezi')
    if (club.contact.email) expect(href).toEndWith('?subject=Hallo%20%26%20gr%C3%BCezi')
    else expect(kind === 'instagram' ? href : '#agenda').toBe(instagramUrl || '#agenda')
  })
})

test('Swiss spelling: no ß anywhere in the content', () => {
  expect(JSON.stringify([club, all, gallery])).not.toContain('ß')
})

test('the social preview exists', () => {
  expect(existsSync(new URL('../public/og-image.jpg', import.meta.url))).toBeTrue()
})
