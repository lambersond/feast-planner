import 'server-only'

// The database keeps a day as a date with no time zone, which Prisma reads
// and writes as midnight UTC

/** The stored date for a calendar day such as 2026-10-12. */
export const toStoredDate = (day: string) => new Date(`${day}T00:00:00.000Z`)

/** The calendar day of a stored date. */
export const fromStoredDate = (date: Date) => date.toISOString().slice(0, 10)

const DAY_MS = 86_400_000

/**
 * The first day whose meals may still be to come for someone: yesterday, as
 * the server's clock has it in UTC, since it's earlier in the day where
 * they are when they're behind UTC.
 */
export const firstDayToCome = (now: Date) =>
  fromStoredDate(new Date(now.getTime() - DAY_MS))

// The earliest day taken from a browser
const FIRST_BROWSER_DAY = '2000-01-01'

/**
 * Whether `day` could be a browser's day, or `daysAfter` days after it, at
 * `now`: from 2000 on, and no later than that, after the server's day in
 * UTC, plus one, as a browser's day is at most a day ahead of UTC. A
 * device whose clock is wrong can send any other.
 */
export const isBrowserDay = (day: string, now: Date, daysAfter = 0) =>
  day >= FIRST_BROWSER_DAY &&
  day <= fromStoredDate(new Date(now.getTime() + (daysAfter + 1) * DAY_MS))
