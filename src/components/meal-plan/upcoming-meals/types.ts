import type { UpcomingMeal } from '@/hooks/use-planned-meals'
import type { MealGroup, MealTime } from '@/utils/meal-schedule'

/** Takes one recipe of a meal off the plan. */
export type RemoveMeal = (meal: UpcomingMeal) => void

/**
 * Marks every recipe of a meal cooked, which takes the meal off the plan.
 * `from` is where it was done, which is where focus goes back after Undo.
 */
export type CookMeal = (
  group: MealGroup<UpcomingMeal>,
  from: 'card' | 'menu',
) => void

/** Opens the chooser for another recipe to have with a meal. */
export type AddDish = (time: MealTime) => void

/** A meal's key, such as "2026-10-12 dinner". */
export const mealKey = ({ date, slot }: MealTime) => `${date} ${slot}`
