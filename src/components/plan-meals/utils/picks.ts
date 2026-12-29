import { MEAL_SLOTS, type MealSlot } from '@/constants'
import { planningDays } from '@/utils/meal-schedule'
import type { PickedMeal } from '../types'
import type { MealAssignment } from '@/schemas/meal-plan-schema'
import type { RecipeSummary } from '@/schemas/types'
import type { MealTime } from '@/utils/types'

type TitledMeal = MealTime & { recipe: { title: string } }

/** The days to choose from, for the first day and for each pick. */
export function plannerDays(today: string, start: string, picks: MealTime[]) {
  const latestDay = [start, ...picks.map(meal => meal.date)]
    .toSorted((a, b) => a.localeCompare(b))
    .at(-1)
  return planningDays(today, latestDay ?? today)
}

/**
 * Whether there's another recipe to swap a pick for, and whether the picks
 * fall short of the count because they hold every recipe that matches.
 */
export function pickRoom(
  picks: PickedMeal[],
  candidates: RecipeSummary[],
  count: number,
) {
  const picked = new Set(picks.map(meal => meal.recipe.id))
  const canSwap = candidates.some(recipe => !picked.has(recipe.id))
  // The picks hold every recipe that matches, and there's still room
  const ranOut =
    picks.length < count &&
    !canSwap &&
    picks.every(meal => candidates.includes(meal.recipe))
  return { canSwap, ranOut }
}

/** The `recipes` that aren't picked yet. */
export function unpicked(picks: PickedMeal[], recipes: RecipeSummary[]) {
  const picked = new Set(picks.map(meal => meal.recipe.id))
  return recipes.filter(recipe => !picked.has(recipe.id))
}

// What else is planned for the same meal, so moving a pick there is no surprise
export function sharedWith(
  index: number,
  picks: TitledMeal[],
  upcoming: TitledMeal[],
) {
  const { date, slot } = picks[index]
  return [
    ...upcoming.filter(meal => meal.date === date && meal.slot === slot),
    ...picks.filter(
      (meal, at) => at !== index && meal.date === date && meal.slot === slot,
    ),
  ].map(meal => meal.recipe.title)
}

/** The picks as meals to plan, or to keep. */
export function toAssignments(picks: PickedMeal[]): MealAssignment[] {
  return picks.map(({ recipe, date, slot }) => ({
    recipeId: recipe.id,
    date,
    slot,
  }))
}

/** The meals of the day with one turned on or off, in the day's order. */
export function toggleSlot(slots: MealSlot[], slot: MealSlot) {
  const next = slots.includes(slot)
    ? slots.filter(item => item !== slot)
    : [...slots, slot]
  return MEAL_SLOTS.filter(item => next.includes(item))
}
