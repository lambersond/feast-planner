/** @jest-environment node */
import { isBrowserDay } from './calendar-day'

describe('server/calendar-day', () => {
  // Late on December 26 in UTC, when it's already the 27th east of it
  const NOW = new Date('2026-12-26T23:00:00Z')

  it.each([
    ['today in UTC', '2026-12-26', 0, true],
    ['a day ahead, as in Kiribati', '2026-12-27', 0, true],
    ['two days ahead', '2026-12-28', 0, false],
    ['the day after a day ahead', '2026-12-28', 1, true],
    ['three days ahead', '2026-12-29', 1, false],
    ['long ago, but this century', '2000-01-01', 0, true],
    ['before 2000', '1999-12-31', 0, false],
  ])('takes %s as a browser’s day: %s', (_, day, daysAfter, taken) => {
    expect(isBrowserDay(day, NOW, daysAfter)).toBe(taken)
  })
})
