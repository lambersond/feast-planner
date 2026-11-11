import { z } from 'zod'

// Whether this runtime can tell the time there, which is all the hourly run
// needs of a time zone
function isTimeZone(timeZone: string) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone })
    return true
  } catch {
    return false
  }
}

/**
 * Someone's daily reminder of the day's meals: on, at an hour of the day
 * (0 to 23) in their time zone, such as America/Chicago, or off.
 */
export const mealReminderSchema = z.discriminatedUnion('on', [
  z.object({
    on: z.literal(true),
    hour: z.number().int().min(0).max(23),
    timeZone: z.string().min(1).max(64).refine(isTimeZone),
  }),
  z.object({ on: z.literal(false) }),
])

export type MealReminderSetting = z.infer<typeof mealReminderSchema>
