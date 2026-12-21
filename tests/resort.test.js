import { describe, expect, test } from 'bun:test'
import { events, pendingEvents } from '../src/data/events.js'
import { layoutRuns } from '../src/terrain/resort.js'

const PATHS = 7 // so many different runs are on the mountain

const length = (path) =>
  path.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - path[i][0], z - path[i][1]), 0)
const day = (iso) => new Date(`${iso}T12:00:00`)
/** Five events per season, one of them featured, in no particular order. */
const season = (year) =>
  ['08-15', '01-10', '10-08', '03-06', '03-26'].map((date) => ({
    id: `${year}-${date}`,
    date: `${year}-${date}`,
    featured: date === '03-06',
  }))

describe('layoutRuns: the agenda as a trail map', () => {
  const runs = layoutRuns(events, pendingEvents, day('2026-12-21'))

  test('every upcoming event has a run of its own, as long as there are enough', () => {
    const upcoming = [...events, ...pendingEvents]
    expect(runs.length).toBe(Math.min(PATHS, upcoming.length))
    expect(new Set(runs.map((run) => run.path)).size).toBe(runs.length)
    for (const run of runs) expect(upcoming).toContain(run.event)
  })

  test('runs stay on the map and go downhill (towards the viewer)', () => {
    for (const { path } of runs) {
      for (const [x, z] of path) {
        expect(Math.abs(x)).toBeLessThanOrEqual(1)
        expect(Math.abs(z)).toBeLessThanOrEqual(1)
      }
      expect(path.at(-1)[1]).toBeGreaterThan(path[0][1])
    }
  })

  test('events without a date are dashed', () => {
    for (const { event, dashed } of runs) expect(dashed).toBe(!event.date)
  })

  test('next season next to the last one: upcoming events first, the rest gets what is left', () => {
    const [before, after] = [season(2027), season(2028)]
    const result = layoutRuns([...before, ...after], pendingEvents, day('2027-11-01'))
    const served = result.map((run) => run.event)
    for (const event of [...after, ...pendingEvents]) expect(served).toContain(event)
    expect(result.length).toBe(PATHS)
    expect(result.some((run) => run.past)).toBeFalse()
    // the next event comes first
    expect(served[0].date).toBe('2028-01-10')
  })

  test('the upcoming featured event gets the longest run, not the one of last season', () => {
    for (const today of ['2026-11-01', '2027-11-01']) {
      const result = layoutRuns([...season(2027), ...season(2028)], [], day(today))
      const featured = result.find((run) => run.event.featured && !run.past)
      expect(length(featured.path)).toBe(Math.max(...result.map((run) => length(run.path))))
    }
  })

  test('past events keep a run while there is room', () => {
    const result = layoutRuns(season(2027), [], day('2027-04-01'))
    expect(result.filter((run) => run.past).map((run) => run.event.date)).toEqual([
      '2027-01-10',
      '2027-03-06',
      '2027-03-26',
    ])
    expect(new Set(result.map((run) => run.path)).size).toBe(5)
  })

  test('works with an empty and with an overfull agenda', () => {
    expect(layoutRuns([], [], day('2027-01-01'))).toEqual([])
    const tooMany = [2027, 2028, 2029].flatMap(season)
    const result = layoutRuns(tooMany, pendingEvents, day('2026-12-21'))
    expect(result.length).toBe(PATHS)
    for (const run of result) expect(run.path.length).toBeGreaterThan(1)
  })
})
