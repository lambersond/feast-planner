import { MealPlanError } from '@/utils/meal-plan-api'
import type { MealTime } from '@/utils/types'

/** The meals planned for one meal of one day. */
export function plannedFor<T extends MealTime>(
  meals: T[],
  { date, slot }: MealTime,
) {
  return meals.filter(meal => meal.date === date && meal.slot === slot)
}

// Whether the API said what to do, such as sign in again
const saysWhy = (error: unknown): error is MealPlanError =>
  error instanceof MealPlanError &&
  (error.status === 401 || error.status === 404)

/** What to say when planning a meal fails: the API's reason, or `fallback`. */
export function planFailure(error: unknown, fallback: string) {
  return saysWhy(error) ? error.message : fallback
}
