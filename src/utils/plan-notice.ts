import {
  compareMealTimes,
  dateLabel,
  dayName,
  daysBetween,
  type MealTime,
  mealWhen,
  SLOT_LABELS,
  shortDate,
  toDateKey,
  weekStart,
} from './meal-schedule'
import type { PlanNoticeView } from '@/schemas/household-schema'

/** What a notice says: who planned, and the dishes they added. */
export type PlanNoticeWords = Pick<PlanNoticeView, 'from' | 'meals'>

// A meal is one of a day's: dishes eaten together count once
const mealKey = ({ date, slot }: MealTime) => `${date} ${slot}`

const lowerFirst = (text: string) =>
  text.charAt(0).toLowerCase() + text.slice(1)

/**
 * A meal as said in a sentence, such as "dinner tonight" or "lunch on
 * Monday", or without `now` its date, such as "dinner on Tue, Oct 28".
 */
function whichMeal(meal: MealTime, now?: Date) {
  if (now) return lowerFirst(mealWhen(meal, now))
  return `${SLOT_LABELS[meal.slot].toLowerCase()} on ${dateLabel(meal.date)}`
}

/**
 * A day as said in a sentence: "today", "tomorrow" or a day of the week
 * ahead, such as "Monday", or its date, such as "Tue, Oct 28", when it's
 * further, or passed, or without `now`.
 */
function whichDay(date: string, now?: Date) {
  if (now) {
    const days = daysBetween(toDateKey(now), date)
    if (days === 0) return 'today'
    if (days === 1) return 'tomorrow'
    if (days > 1 && days < 7) return dayName(date, now)
  }
  return dateLabel(date)
}

/**
 * What a notice says, such as "Sam added Chicken Tacos to dinner tonight",
 * "Sam planned 2 dishes for dinner tonight", "Sam planned 3 meals for
 * Monday" or "Sam planned 5 meals for Oct 27 – Oct 31". The browser gives
 * `now`, to say days as the app does elsewhere; without it, as on the
 * server, which doesn't know the person's time zone, days are dates.
 */
export function planNoticeText({ from, meals }: PlanNoticeWords, now?: Date) {
  const dishes = meals.toSorted(compareMealTimes)
  const first = dishes.at(0)
  const last = dishes.at(-1)
  if (!first || !last) return `${from} planned meals`

  if (dishes.length === 1) {
    return `${from} added ${first.title} to ${whichMeal(first, now)}`
  }
  const mealCount = new Set(dishes.map(dish => mealKey(dish))).size
  if (mealCount === 1) {
    return `${from} planned ${dishes.length} dishes for ${whichMeal(first, now)}`
  }
  if (first.date === last.date) {
    return `${from} planned ${mealCount} meals for ${whichDay(first.date, now)}`
  }
  return `${from} planned ${mealCount} meals for ${shortDate(first.date)} – ${shortDate(last.date)}`
}

/**
 * Where a notice opens: the Week page at the week of its first day, on the
 * household's plan, whichever plan the device shows.
 */
export function planNoticeUrl(meals: readonly MealTime[]) {
  const first = meals.toSorted(compareMealTimes).at(0)
  const start = first ? `start=${weekStart(first.date)}&` : ''
  return `/week?${start}plan=household`
}

const MINUTE_MS = 60_000

/**
 * When a notice was last added to, as the bell says it: "Just now", "5 min
 * ago", "2 hr ago" earlier today, "Yesterday", or before that its date, such
 * as "Oct 24".
 */
export function noticeWhen(updatedAt: string, now: Date) {
  const changed = new Date(updatedAt)
  // A device's clock a little behind the server's makes it just now
  const minutes = Math.max(
    0,
    Math.floor((now.getTime() - changed.getTime()) / MINUTE_MS),
  )
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`

  const day = toDateKey(changed)
  const days = daysBetween(day, toDateKey(now))
  if (days < 1) return `${Math.floor(minutes / 60)} hr ago`
  if (days === 1) return 'Yesterday'
  return shortDate(day)
}
