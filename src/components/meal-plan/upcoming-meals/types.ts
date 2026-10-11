import type { UpcomingMeal } from '@/hooks/use-planned-meals'
import type { MealGroup, MealTime } from '@/utils/meal-schedule'

/** Takes a meal off the plan. `button` is the Remove button that was used. */
export type RemoveMeal = (meal: UpcomingMeal, button: HTMLButtonElement) => void

/** Marks every recipe of a meal cooked, which takes the meal off the plan. */
export type CookMeal = (group: MealGroup<UpcomingMeal>) => void

/** Opens the chooser for another recipe to have with a meal. */
export type AddDish = (time: MealTime) => void

/** A meal's key while it's being marked cooked, such as "2026-10-12 dinner". */
export const mealKey = ({ date, slot }: MealTime) => `${date} ${slot}`
