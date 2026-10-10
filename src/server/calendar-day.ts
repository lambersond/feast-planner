import 'server-only'

// The database keeps a day as a date with no time zone, which Prisma reads
// and writes as midnight UTC

/** The stored date for a calendar day such as 2026-10-12. */
export const toStoredDate = (day: string) => new Date(`${day}T00:00:00.000Z`)

/** The calendar day of a stored date. */
export const fromStoredDate = (date: Date) => date.toISOString().slice(0, 10)
