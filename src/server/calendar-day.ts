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
