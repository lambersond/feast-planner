import 'server-only'
import { Prisma } from '@prisma/client'
import { fromStoredDate } from '../calendar-day'
import * as repository from './reminder-repository'
import { dishesFor, dueHoursIn, reminderMessage, secondsLeft } from './utils'
import { pushService } from '@/server/push'
import type {
  DueHours,
  DueReminder,
  PlannedDish,
  RemindedPerson,
  ReminderRun,
} from './types'
import type { MealSlot } from '@/constants'
import type { MealReminderSetting } from '@/schemas/meal-reminder-schema'

// How many reminders are sent together, each lot with one read of each kind
const BATCH = 100

// A run starts no lot after this, well before Vercel stops it at 300 s
const RUN_MS = 200_000

// Prisma's messages can quote what was written, which names people and their
// dishes, so only the kind of failure is logged
function reason(error: unknown) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) return error.code
  return error instanceof Error ? error.name : typeof error
}

/** Someone's reminder: when it comes, while it's on. */
export async function reminderFor(
  userId: number,
): Promise<MealReminderSetting> {
  const reminder = await repository.findReminder(userId)
  return reminder ? { on: true, ...reminder } : { on: false }
}

/** Turns someone's reminder on, at an hour in their time zone, or off. */
export async function setReminder(
  userId: number,
  setting: MealReminderSetting,
) {
  await (setting.on
    ? repository.saveReminder(userId, setting.hour, setting.timeZone)
    : repository.deleteReminder(userId))
}

// The people reminded, each with whose recipes they see
async function withHouseholds(due: DueReminder[]): Promise<RemindedPerson[]> {
  const households = await repository.findHouseholds(
    due.map(person => person.userId),
  )
  const byPerson = new Map(households.map(found => [found.userId, found]))
  return due.map(person => {
    const found = byPerson.get(person.userId)
    if (!found) return { ...person, memberIds: [person.userId] }
    return {
      ...person,
      householdId: found.householdId,
      memberIds: found.household.members.map(member => member.userId),
    }
  })
}

// The dishes planned for these people's days, as the reminder reads them
async function plannedFor(people: RemindedPerson[]): Promise<PlannedDish[]> {
  const rows = await repository.findDishes(people)
  return rows.map(({ userId, householdId, date, slot, recipe }) => ({
    userId: userId ?? undefined,
    householdId: householdId ?? undefined,
    date: fromStoredDate(date),
    slot: slot.toLowerCase() as MealSlot,
    title: recipe.title,
  }))
}

/**
 * Sends one lot of due reminders at `at`: marks each sent for the day
 * first, so no other run sends it again, then notifies each person marked
 * of their day's meals, for that day only, or nobody, when they have none
 * planned. A failure is only logged, and the rest of the run carries on.
 */
async function remind(due: DueReminder[], at: Date) {
  try {
    const claimed = await repository.claim(due)
    if (claimed.length === 0) return { sent: 0, empty: 0 }

    const people = await withHouseholds(claimed)
    const planned = await plannedFor(people)
    const messages = people.flatMap(person => {
      const message = reminderMessage(dishesFor(person, planned))
      if (!message) return []
      const ttl = secondsLeft(person.today, person.timeZone, at)
      return [{ userId: person.userId, message, ttl }]
    })
    await pushService.notifyEach(messages)
    return { sent: messages.length, empty: claimed.length - messages.length }
  } catch (error) {
    console.error('Sending meal reminders failed:', reason(error))
    return { sent: 0, empty: 0 }
  }
}

// The next lot of reminders due, or none when they can't be read
const nextDue = (hours: DueHours[], after: number) =>
  repository.findDue(hours, after, BATCH).catch(error => {
    console.error('Finding meal reminders due failed:', reason(error))
    return []
  })

/**
 * The hourly run: notifies each person whose reminder's hour it is where
 * they are of the meals planned for their day, once a day at most, a lot
 * at a time. Nobody with nothing planned is notified, and their day counts
 * as done, so a meal planned later that day sends nothing. `at` is when it
 * runs, for tests.
 */
export async function sendDueReminders(at = new Date()): Promise<ReminderRun> {
  const run: ReminderRun = { due: 0, sent: 0, empty: 0 }
  const zones = await repository.findTimeZones().catch(error => {
    console.error('Finding meal reminders’ time zones failed:', reason(error))
    return []
  })
  const hours = dueHoursIn(zones, at)
  if (hours.length === 0) return run

  const started = Date.now()
  let after = 0
  while (Date.now() - started < RUN_MS) {
    const due = await nextDue(hours, after)
    if (due.length === 0) break

    const { sent, empty } = await remind(due, at)
    run.due += due.length
    run.sent += sent
    run.empty += empty
    if (due.length < BATCH) break
    after = due.at(-1)?.userId ?? after
  }
  return run
}
