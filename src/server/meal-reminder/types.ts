import type { MealSlot } from '@/constants'

/**
 * The reminders due in one time zone in this run: those at `hours` there,
 * on its day `today`, such as 2026-11-11.
 */
export type DueHours = { timeZone: string; hours: number[]; today: string }

/** Someone whose reminder is due, for their day `today` where they are. */
export type DueReminder = { userId: number; today: string; timeZone: string }

/**
 * Someone reminded today, with whose recipes they see: their household's
 * members, or just them out of one.
 */
export type RemindedPerson = DueReminder & {
  householdId?: number
  memberIds: number[]
}

/**
 * A dish planned for a day, on someone's own plan (`userId`) or a
 * household's (`householdId`).
 */
export type PlannedDish = {
  userId?: number
  householdId?: number
  date: string
  slot: MealSlot
  title: string
}

/** A dish planned for someone's day. */
export type ReminderDish = {
  slot: MealSlot
  title: string
  /** Whose plan it's on: the household's, or their own. */
  plan: 'household' | 'me'
}

/** What an hourly run did. */
export type ReminderRun = {
  /** Reminders due, sent or not. */
  due: number
  /** People notified of their day's meals. */
  sent: number
  /** People with nothing planned for the day, who weren't. */
  empty: number
}
