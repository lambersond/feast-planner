import { mealKey } from '../utils/meals'
import {
  groupByDay,
  isMealOver,
  mealCount,
  throughDay,
  toDateKey,
} from '@/utils/meal-schedule'
import type { MealTime, UpcomingMeal } from '@/utils/types'

// Such as "5 meals planned through Friday". A main and a side for the same
// dinner count as one meal.
function planSummary(count: number, lastDay: string, now: Date) {
  return `${mealCount(count)} planned ${throughDay(lastDay, now)}`
}

/**
 * What the meal plan shows from today on: the meals, by day, those still to
 * come, the next first, and how many, as `planSummary` says it.
 */
export function upcomingAgenda(upcoming: UpcomingMeal[], now: Date) {
  // Left open overnight, yesterday's meals wait for the next refresh to go
  const today = toDateKey(now)
  const meals = upcoming.filter(meal => meal.date >= today)
  const days = groupByDay(meals)
  const comingUp = days
    .flatMap(day => day.slots)
    .filter(group => !isMealOver(group, now))
  const next = comingUp.at(0)
  const lastDay = comingUp.at(-1)?.date ?? today

  return {
    meals,
    days,
    comingUp,
    next,
    // Only meals over earlier today can be left once nothing is coming up
    onlyEarlier: meals.length > 0 && !next,
    summary:
      comingUp.length > 0
        ? planSummary(comingUp.length, lastDay, now)
        : undefined,
  }
}

/**
 * The meal the Up next card shows, by its `mealKey`, or the first when
 * there's no key or its meal's gone, with it the meals either side, in
 * order, for a finger to swipe to.
 */
export function cardMeals<T extends MealTime>(
  comingUp: readonly T[],
  key?: string,
) {
  const index = Math.max(
    0,
    comingUp.findIndex(meal => mealKey(meal) === key),
  )
  return {
    shown: comingUp[index],
    around: comingUp.slice(Math.max(0, index - 1), index + 2),
  }
}

// What goes before each side, such as ", " or " and "
export function joiner(index: number, count: number) {
  if (index === 0) return ''
  if (index < count - 1) return ', '
  return count > 2 ? ', and ' : ' and '
}
