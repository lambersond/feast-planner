import { MEAL_SLOTS } from '@/constants'
import { listOf } from '@/utils/list-of'
import { SLOT_LABELS } from '@/utils/meal-schedule'
import type {
  DueHours,
  PlannedDish,
  RemindedPerson,
  ReminderDish,
} from './types'
import type { PushMessage } from '@/schemas/types'

const MINUTE_MS = 60_000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS

// Vercel starts the hourly run on the hour, or a little after. One started a
// few minutes early still counts as that hour's, so no hour is missed
const EARLY_MS = 5 * MINUTE_MS

// The service worker tags notifications by title, so today's replaces
// yesterday's on a phone rather than piling up beside it
const TITLE = 'Today’s meals'

// A phone shows a line or two, and all of it once it's opened up
const MAX_BODY = 200

const clocks = new Map<string, Intl.DateTimeFormat>()

// Reads the clocks in a time zone, made once per zone, as making one is slow
function clockIn(timeZone: string) {
  let clock = clocks.get(timeZone)
  if (!clock) {
    clock = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    })
    clocks.set(timeZone, clock)
  }
  return clock
}

/** What clocks in a time zone say at `at`, as that time in UTC, in ms. */
function wallClock(at: number, timeZone: string) {
  const parts = Object.fromEntries(
    clockIn(timeZone)
      .formatToParts(at)
      .map(({ type, value }) => [type, Number(value)]),
  )
  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
  )
}

const HOURS = Array.from({ length: 24 }, (_, hour) => hour)

/**
 * The hours of the day whose reminders the run at `at` sends in a time
 * zone, and the day it is there. Each run sends those whose hour on clocks
 * there began since the run before, an hour earlier: the hour it is, and an
 * hour the clocks skipped as they sprang forward, so a reminder then comes
 * at the next. One skipped just before midnight, as in Greenland, has no
 * next hour that day, so that day's doesn't come: the next is tomorrow,
 * when the day's meals would be yesterday's. As clocks fall back, an hour
 * they go through twice began only once, so it's sent once. Where clocks
 * are half an hour off the hour, as in India, a reminder comes half an hour
 * after its hour.
 */
export function dueHours(timeZone: string, at: Date): DueHours {
  const run = Math.floor((at.getTime() + EARLY_MS) / HOUR_MS) * HOUR_MS
  const now = wallClock(run, timeZone)
  const before = wallClock(run - HOUR_MS, timeZone)
  const midnight = now - (now % DAY_MS)
  const hours = HOURS.filter(hour => {
    const time = midnight + hour * HOUR_MS
    return before < time && time <= now
  })
  const today = new Date(midnight).toISOString().slice(0, 10)
  return { timeZone, hours, today }
}

/**
 * The hours due in each of these time zones in the run at `at`, leaving out
 * zones where none are. A zone this runtime can't read the time in is left
 * out too, as its reminders can't be told apart from the rest.
 */
export function dueHoursIn(timeZones: string[], at: Date): DueHours[] {
  return timeZones.flatMap(timeZone => {
    try {
      const due = dueHours(timeZone, at)
      return due.hours.length > 0 ? [due] : []
    } catch {
      return []
    }
  })
}

/**
 * How many seconds are left at `at` of the day `today` in a time zone, so a
 * reminder of its meals isn't delivered once it's over, as to a phone that
 * was off till then. None once it's over.
 */
export function secondsLeft(today: string, timeZone: string, at: Date) {
  // The midnight it ends at there, as UTC has that time; then as it is,
  // by how far clocks there are from UTC then, found again from the first
  // guess in case they changed in between
  const midnight = Date.parse(today) + DAY_MS
  const guess = midnight - (wallClock(midnight, timeZone) - midnight)
  const end = midnight - (wallClock(guess, timeZone) - guess)
  return Math.max(0, Math.floor((end - at.getTime()) / 1000))
}

/**
 * The dishes planned for someone's day, out of those found for everyone
 * reminded with them: on their own plan, and their household's.
 */
export function dishesFor(
  person: RemindedPerson,
  planned: PlannedDish[],
): ReminderDish[] {
  return planned.flatMap<ReminderDish>(
    ({ userId, householdId, date, slot, title }) => {
      if (date !== person.today) return []
      if (householdId !== undefined) {
        return householdId === person.householdId
          ? [{ slot, title, plan: 'household' }]
          : []
      }
      return userId === person.userId ? [{ slot, title, plan: 'me' }] : []
    },
  )
}

// One plan's dishes for a meal, such as "Chili with Rice and Salad": the
// first planned, which the plan shows as the meal, then the rest, its sides
function mealText(titles: string[]) {
  const [main, ...sides] = new Set(titles)
  return sides.length > 0 ? `${main} with ${listOf(sides)}` : main
}

// A meal of the day, such as "Dinner: Chili with Rice", with the
// household's dishes for it before their own
function slotText(dishes: ReminderDish[]) {
  const plans = (['household', 'me'] as const)
    .map(plan =>
      dishes.filter(dish => dish.plan === plan).map(dish => dish.title),
    )
    .filter(titles => titles.length > 0)
  return `${SLOT_LABELS[dishes[0].slot]}: ${plans.map(titles => mealText(titles)).join('; ')}`
}

const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' })

// The text, or as much of it as fits with "…", cut between the characters
// people see, so an emoji in a dish's name is never cut in two
function trimmed(text: string) {
  if (text.length <= MAX_BODY) return text
  let kept = ''
  for (const { segment } of graphemes.segment(text)) {
    if (kept.length + segment.length >= MAX_BODY) break
    kept += segment
  }
  return `${kept.trimEnd()}…`
}

/**
 * The notification of someone's day's meals, such as "Breakfast: Pancakes ·
 * Dinner: Chili with Rice and Salad", in the order they're eaten, opening
 * the home page, which shows them. None when nothing's planned.
 */
export function reminderMessage(
  dishes: ReminderDish[],
): PushMessage | undefined {
  const meals = MEAL_SLOTS.map(slot =>
    dishes.filter(dish => dish.slot === slot),
  ).filter(meal => meal.length > 0)
  if (meals.length === 0) return

  const body = meals.map(meal => slotText(meal)).join(' · ')
  return { title: TITLE, body: trimmed(body), url: '/' }
}
