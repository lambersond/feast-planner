import { mealKey } from '../utils/meals'
import { MEAL_SLOTS } from '@/constants'
import { dateKeySchema } from '@/schemas/meal-plan-schema'
import {
  addDays,
  compareDishes,
  compareMealTimes,
  dayName,
  daysFrom,
  fromDateKey,
  isMealOver,
  mealCount,
  mealName,
  mealPhrase,
  shortDate,
  weekStart,
} from '@/utils/meal-schedule'
import { withRecipes } from '@/utils/planned-meals'
import type { PlannedMeal, RecipeSummary } from '@/schemas/types'
import type { MealTime, UpcomingMeal } from '@/utils/types'

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' })

/** The day of the week a day falls on, such as "Mon". */
export const shortWeekday = (date: string) => weekday.format(fromDateKey(date))

/** The day of the month, such as 12 for 2026-10-12. */
export const dayOfMonth = (date: string) => Number(date.slice(8))

/**
 * The week to show: the one with `asked` in it, or this week when that isn't
 * a day. With its days, Sunday to Saturday, and its days before today, if
 * any, which the plan loaded from today on doesn't hold.
 */
export function weekOf(asked: string | undefined, today: string) {
  const start = weekStart(
    dateKeySchema.safeParse(asked).success && asked ? asked : today,
  )
  const days = daysFrom(start, 7)
  const end = days[6]
  const pastTo = end < today ? end : addDays(today, -1)
  return {
    start,
    days,
    end,
    thisWeek: start === weekStart(today),
    past: start < today ? { from: start, to: pastTo } : undefined,
  }
}

/**
 * What's planned for the week, each dish with its recipe, in the order
 * they're eaten, each meal's main dish first: the days before today as they
 * were loaded, leaving out dishes whose recipe is gone, then the rest of the
 * week from the plan loaded from today on.
 */
export function weekMeals(
  past: PlannedMeal[],
  fromToday: UpcomingMeal[],
  recipes: RecipeSummary[],
  { start, end }: { start: string; end: string },
  today: string,
): UpcomingMeal[] {
  return [
    ...withRecipes(past, recipes),
    ...fromToday.filter(
      meal => meal.date >= today && meal.date >= start && meal.date <= end,
    ),
  ].toSorted(compareDishes)
}

// The next meal on the plan, which is this week's only if it's in it
export const nextMeal = (fromToday: UpcomingMeal[], now: Date) =>
  fromToday
    .filter(meal => !meal.cookedOn && !isMealOver(meal, now))
    .toSorted(compareMealTimes)
    .at(0)

// Such as "4 meals, 2 cooked". A main and a side for one dinner are one meal.
export function weekSummary(meals: PlannedMeal[]) {
  const times = new Map<string, boolean>()
  for (const meal of meals) {
    const key = mealKey(meal)
    times.set(key, (times.get(key) ?? false) || Boolean(meal.cookedOn))
  }
  if (times.size === 0) return 'Nothing planned'
  const cooked = [...times.values()].filter(Boolean).length
  return cooked > 0
    ? `${mealCount(times.size)}, ${cooked} cooked`
    : mealCount(times.size)
}

/**
 * Whether a meal can take another dish: it isn't over, and nothing for it
 * has been cooked.
 */
export function isOpen(time: MealTime, dishes: UpcomingMeal[], now: Date) {
  return !isMealOver(time, now) && !dishes.some(dish => dish.cookedOn)
}

/**
 * A day's meals as its list shows them: each meal with anything planned, or
 * still to come. Meals over with nothing planned are left out.
 */
export function dayMeals(date: string, meals: UpcomingMeal[], now: Date) {
  return MEAL_SLOTS.flatMap(slot => {
    const time = { date, slot }
    const dishes = meals.filter(meal => meal.slot === slot)
    return dishes.length > 0 || isOpen(time, dishes, now)
      ? [{ time, dishes }]
      : []
  })
}

/** The meals of a day with anything planned, breakfast first. */
export const plannedSlots = (meals: UpcomingMeal[]) =>
  MEAL_SLOTS.filter(slot => meals.some(meal => meal.slot === slot))

/** A day as its button says it, such as "Today, Oct 14, 2 meals". */
export function dayButtonLabel(date: string, planned: number, now: Date) {
  const day = `${dayName(date, now)}, ${shortDate(date)}`
  return planned > 0 ? `${day}, ${mealCount(planned)}` : day
}

/**
 * Whether a dish gets a menu to move it or take it off the plan: one not
 * marked cooked, still to come or missed. A dish cooked is part of what was
 * had, so it stays.
 */
export const getsDishMenu = (dish: PlannedMeal) => !dish.cookedOn

/**
 * A dish's meal, to go in the middle of a sentence: when it's to be had,
 * such as "dinner tonight" or "lunch on Friday", or, once it's over, which
 * it was, such as "today’s breakfast" or "Tuesday’s dinner".
 */
export const dishMealPhrase = (time: MealTime, now: Date) =>
  isMealOver(time, now) ? mealName(time, now) : mealPhrase(time, now)

const capitalized = (phrase: string) =>
  phrase.charAt(0).toUpperCase() + phrase.slice(1)

/**
 * A dish's menu's heading: the dish and its meal, such as "Chili · Dinner
 * tonight", or "Chili · Tuesday’s dinner, missed" once it's over.
 */
export function dishMenuHeading(title: string, time: MealTime, now: Date) {
  const meal = capitalized(dishMealPhrase(time, now))
  return `${title} · ${isMealOver(time, now) ? `${meal}, missed` : meal}`
}

/** Such as "Moved Chili to dinner on Thursday." */
export const movedMessage = (title: string, to: MealTime, now: Date) =>
  `Moved ${title} to ${mealPhrase(to, now)}.`

/** Such as "Removed Chili from Tuesday’s dinner." */
export const removedMessage = (title: string, from: MealTime, now: Date) =>
  `Removed ${title} from ${dishMealPhrase(from, now)}.`
