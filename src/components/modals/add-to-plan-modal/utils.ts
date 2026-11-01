import { plannedFor } from '../utils'
import { MEAL_SLOTS, type MealSlot } from '@/constants'
import { listOf } from '@/utils/list-of'
import type { MealTime } from '@/utils/types'

// The meal of the day a recipe's tags suggest, such as breakfast, or dinner
export function slotFor(tags: string[]): MealSlot {
  const own = new Set(tags.map(tag => tag.toLowerCase()))
  return MEAL_SLOTS.find(slot => own.has(slot)) ?? 'dinner'
}

/**
 * What's planned for the meal: whether the recipe is already, and the
 * titles of the others, which it would join.
 */
export function mealCompany(
  upcoming: (MealTime & { recipe: { id: number; title: string } })[],
  time: MealTime,
  recipeId: number,
) {
  const sharing = plannedFor(upcoming, time)
  const already = sharing.some(meal => meal.recipe.id === recipeId)
  const others = sharing
    .filter(meal => meal.recipe.id !== recipeId)
    .map(meal => meal.recipe.title)
  return { already, others }
}

// Such as "It joins Soup and Bread for this meal."
export function joinNote(already: boolean, others: string[]) {
  if (already) return 'It’s planned for this meal already.'
  if (others.length > 0) return `It joins ${listOf(others)} for this meal.`
  return 'Nothing else is planned for this meal yet.'
}
