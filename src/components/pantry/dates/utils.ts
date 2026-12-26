import { appDaySchema } from '@/schemas/pantry-schema'
import type { DatesEntered, DatesProblems } from './types'

const STORED_ON_PROBLEM = 'Pick the day it was stored, up to today.'
const EXPIRES_ON_PROBLEM = 'Check the expiry date.'

// Whether a field's date is a whole day the app takes. A field can give a
// year of five digits or more, which as text would sort among these.
const isAppDay = (day: string) => appDaySchema.safeParse(day).success

/**
 * What's wrong with the dates picked, on the browser's day `today`: Stored
 * on is needed, and can't be after today; Expires on can be empty, but not
 * half typed. Both have to fall in the days the app takes.
 */
export function datesProblems(
  { storedOn, expiresOn, expiryUnfinished }: DatesEntered,
  today: string,
): DatesProblems {
  const problems: DatesProblems = {}
  if (!isAppDay(storedOn) || storedOn > today) {
    problems.storedOn = STORED_ON_PROBLEM
  }
  const badExpiry = expiresOn !== '' && !isAppDay(expiresOn)
  if (expiryUnfinished || badExpiry) problems.expiresOn = EXPIRES_ON_PROBLEM
  return problems
}
