import { byMainFirst } from './main-dish'
import { MEAL_SLOTS, type MealSlot } from '@/constants'
import type { DayGroup, MealDish, MealTime } from './types'

export const SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
}

// When each meal is over, in minutes after midnight. After that the next meal
// is the one coming up.
const SLOT_ENDS: Record<MealSlot, number> = {
  breakfast: 11 * 60,
  lunch: 15 * 60,
  dinner: 21 * 60,
}

const DAY_MS = 86_400_000

const pad = (value: number) => String(value).padStart(2, '0')

/** The day `date` falls on where the user is, such as 2026-10-12. */
export function toDateKey(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Midnight at the start of a day, where the user is. */
export function fromDateKey(key: string) {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function addDays(key: string, days: number) {
  const date = fromDateKey(key)
  date.setDate(date.getDate() + days)
  return toDateKey(date)
}

/** Whole days from one day to another, negative when `to` comes first. */
export function daysBetween(from: string, to: string) {
  // Rounding absorbs the 23 and 25 hour days that daylight saving makes
  return Math.round(
    (fromDateKey(to).getTime() - fromDateKey(from).getTime()) / DAY_MS,
  )
}

/** `date`, or `today` when there's no date or it has passed. */
export function dayFrom(date: string | undefined, today: string) {
  if (!date || date < today) return today
  return date
}

/** The Sunday that starts the week a day is in. */
export function weekStart(date: string) {
  return addDays(date, -fromDateKey(date).getDay())
}

/** `count` days in a row, starting with `from`. */
export function daysFrom(from: string, count: number) {
  return Array.from({ length: count }, (_, index) => addDays(from, index))
}

// How far ahead meals can be planned, unless they're already further out
const DAYS_AHEAD = 28

/**
 * The days a meal can be planned for, from `today` on: four weeks of them,
 * or as far as `furthest` when that's later.
 */
export function planningDays(today: string, furthest: string) {
  return daysFrom(today, Math.max(DAYS_AHEAD, daysBetween(today, furthest) + 1))
}

/** For sorting: earlier days first, then breakfast, lunch and dinner. */
export function compareMealTimes(a: MealTime, b: MealTime) {
  return (
    a.date.localeCompare(b.date) ||
    MEAL_SLOTS.indexOf(a.slot) - MEAL_SLOTS.indexOf(b.slot)
  )
}

/**
 * For sorting a plan's dishes: by meal, as `compareMealTimes` has them, then
 * each meal's main dish first and the rest in the order they were planned.
 */
export const compareDishes = (a: MealTime & MealDish, b: MealTime & MealDish) =>
  compareMealTimes(a, b) || byMainFirst(a, b)

/**
 * Meals grouped by day and then by meal of the day, earliest first, each
 * meal's main dish first.
 */
export function groupByDay<T extends MealTime & MealDish>(
  meals: T[],
): DayGroup<T>[] {
  const days: DayGroup<T>[] = []
  for (const meal of meals.toSorted(compareDishes)) {
    let day = days.at(-1)
    if (day?.date !== meal.date) {
      day = { date: meal.date, slots: [] }
      days.push(day)
    }
    let group = day.slots.at(-1)
    if (group?.slot !== meal.slot) {
      group = { date: meal.date, slot: meal.slot, meals: [] }
      day.slots.push(group)
    }
    group.meals.push(meal)
  }
  return days
}

/** Whether a meal's time has passed, so it's no longer coming up. */
export function isMealOver({ date, slot }: MealTime, now: Date) {
  const today = toDateKey(now)
  if (date !== today) return date < today
  return now.getHours() * 60 + now.getMinutes() >= SLOT_ENDS[slot]
}

const timeKey = ({ date, slot }: MealTime) => `${date} ${slot}`

type OpenTimesOptions = {
  /** The first day to fill. Days before today count as today. */
  start: string
  /** Which meals of the day to fill. */
  slots: readonly MealSlot[]
  /** Meals already planned, which are skipped. */
  taken?: readonly MealTime[]
  now: Date
}

/**
 * The first `count` meals from the day `start` on, of the kinds in `slots`,
 * leaving out ones that are over or `taken`.
 */
export function openMealTimes(
  count: number,
  { start, slots, taken = [], now }: OpenTimesOptions,
): MealTime[] {
  const chosen = MEAL_SLOTS.filter(slot => slots.includes(slot))
  const busy = new Set(taken.map(time => timeKey(time)))
  const times: MealTime[] = []
  if (chosen.length === 0) return times

  const today = toDateKey(now)
  let date = start
  if (date < today) date = today
  // Each day has at least one chosen meal, and only today's can be over, so
  // this many days always has room
  for (let days = count + busy.size + 1; days > 0; days--) {
    for (const slot of chosen) {
      const time = { date, slot }
      if (times.length === count) return times
      if (!busy.has(timeKey(time)) && !isMealOver(time, now)) times.push(time)
    }
    date = addDays(date, 1)
  }
  return times
}

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long' })
const shortDay = new Intl.DateTimeFormat('en-US', { weekday: 'short' })
const monthDay = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
})

function relativeDay(date: string, now: Date) {
  const days = daysBetween(toDateKey(now), date)
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
}

/** The day of the week a day falls on, such as "Mon". */
export const shortWeekday = (date: string) => shortDay.format(fromDateKey(date))

/** Such as "Oct 12". */
export function shortDate(date: string) {
  return monthDay.format(fromDateKey(date))
}

/**
 * A day by its date, such as "Tue, Oct 28", however near it is, as for
 * someone whose today isn't known.
 */
export function dateLabel(date: string) {
  return `${shortWeekday(date)}, ${shortDate(date)}`
}

/**
 * A meal by its day, however near it is, as a page's title names it, such
 * as "Dinner, Tue Nov 25".
 */
export function mealTitle({ date, slot }: MealTime) {
  return `${SLOT_LABELS[slot]}, ${shortWeekday(date)} ${shortDate(date)}`
}

/** "Today", "Tomorrow", or the day of the week, such as "Monday". */
export function dayName(date: string, now: Date) {
  return relativeDay(date, now) ?? weekday.format(fromDateKey(date))
}

/**
 * A day of the week just gone: "Yesterday", or as `dayName` has it, such as
 * "Today" or "Monday".
 */
export function recentDayName(date: string, now: Date) {
  return daysBetween(date, toDateKey(now)) === 1
    ? 'Yesterday'
    : dayName(date, now)
}

/** A day in a list of days, such as "Today, Oct 10" or "Mon, Oct 12". */
export function dayLabel(date: string, now: Date) {
  const name = relativeDay(date, now)
  return name ? `${name}, ${shortDate(date)}` : dateLabel(date)
}

/**
 * How far meals go, such as "for today", "through Friday" or "through Fri,
 * Oct 23" when it's a week or more away.
 */
export function throughDay(lastDay: string, now: Date) {
  const days = daysBetween(toDateKey(now), lastDay)
  if (days === 0) return 'for today'
  if (days === 1) return 'through tomorrow'
  if (days > 1 && days < 7) return `through ${dayName(lastDay, now)}`
  return `through ${dayLabel(lastDay, now)}`
}

/** When a meal is, such as "Dinner tonight" or "Lunch on Monday". */
export function mealWhen({ date, slot }: MealTime, now: Date) {
  const meal = SLOT_LABELS[slot]
  const days = daysBetween(toDateKey(now), date)

  if (days === 0) return `${meal} ${slot === 'dinner' ? 'tonight' : 'today'}`
  if (days === 1) return `${meal} tomorrow`
  if (days > 1 && days < 7) {
    return `${meal} on ${weekday.format(fromDateKey(date))}`
  }
  return `${meal} on ${dayLabel(date, now)}`
}

/**
 * When a meal is, to go in the middle of a sentence, such as "dinner
 * tonight" or "lunch on Monday".
 */
export function mealPhrase(time: MealTime, now: Date) {
  const when = mealWhen(time, now)
  return when.charAt(0).toLowerCase() + when.slice(1)
}

/** Such as "1 meal" or "4 meals". */
export const mealCount = (count: number) =>
  `${count} ${count === 1 ? 'meal' : 'meals'}`

/**
 * A meal of today or a day before, to go in the middle of a sentence:
 * "tonight’s dinner", "today’s lunch", "yesterday’s dinner", or by the day
 * of the week within a week, such as "Tuesday’s dinner", then by its date,
 * such as "dinner on Tue, Oct 6".
 */
export function mealName({ date, slot }: MealTime, now: Date) {
  const meal = SLOT_LABELS[slot].toLowerCase()
  const ago = daysBetween(date, toDateKey(now))

  if (ago === 0) return `${slot === 'dinner' ? 'tonight' : 'today'}’s ${meal}`
  if (ago === 1) return `yesterday’s ${meal}`
  if (ago > 1 && ago < 7) {
    return `${weekday.format(fromDateKey(date))}’s ${meal}`
  }
  return `${meal} on ${dateLabel(date)}`
}
