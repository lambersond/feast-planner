import { useSyncExternalStore } from 'react'
import { useSession } from 'next-auth/react'
import { toAssignments } from './utils/picks'
import { useNow } from '@/hooks/use-now'
import { useMealTimesTaken } from '@/hooks/use-planned-meals'
import { useRecipes } from '@/hooks/use-recipes'
import { useVariety } from '@/hooks/use-variety'
import {
  getPlan,
  type MealPlan,
  serverPlan,
  setPlan,
  storageKey,
  subscribe,
} from '@/utils/meal-plan-store'
import { dayFrom, openMealTimes, toDateKey } from '@/utils/meal-schedule'
import { pickMeals, swapMeal } from '@/utils/pick-meals'
import type { MealPlanSettings, PickedMeal } from './types'
import type { RecipeSummary } from '@/schemas/types'
import type { MealTime, Weigh } from '@/utils/types'

/**
 * The meals picked in the planner, when to have each, and the settings used
 * to pick them. Saved in this browser until they're added to the plan, so
 * they're still there after viewing a recipe.
 *
 * Use it once the meal plan has loaded, so picks moved on as it opens don't
 * land on meals already planned.
 */
export function useMealPlan() {
  const { data: session } = useSession()
  const key = storageKey(session?.user?.id)
  const recipes = useRecipes()
  const taken = useMealTimesTaken()
  const { weigh } = useVariety()
  const now = useNow()
  // Each person has their own plan, so signing in as someone else switches
  const plan = useSyncExternalStore(
    subscribe,
    () => getPlan(key, taken),
    serverPlan,
  )
  const today = toDateKey(now)
  const start = dayFrom(plan.start, today)

  // Recipes deleted since they were picked drop out
  const byId = new Map(recipes.map(recipe => [recipe.id, recipe]))
  const picks: PickedMeal[] = plan.picks.flatMap(({ recipeId, date, slot }) => {
    const recipe = byId.get(recipeId)
    return recipe ? [{ recipe, date, slot }] : []
  })

  const save = (changes: Partial<MealPlan>) => {
    setPlan(key, { ...getPlan(key), ...changes })
  }

  const savePicks = (
    next: PickedMeal[],
    changes: Partial<MealPlanSettings> = {},
  ) => {
    save({ ...changes, picks: toAssignments(next) })
  }

  // The first open meals of the chosen kinds, skipping ones already planned
  const schedule = (
    meals: RecipeSummary[],
    settings: Pick<MealPlan, 'start' | 'slots'>,
  ): PickedMeal[] => {
    const times = openMealTimes(meals.length, {
      start: dayFrom(settings.start, today),
      slots: settings.slots,
      taken,
      now,
    })
    return meals.map((recipe, index) => ({ recipe, ...times[index] }))
  }

  /**
   * Changes the settings. Choosing other meals of the day or another first
   * day moves the picked meals to match.
   */
  const update = (changes: Partial<MealPlanSettings>) => {
    if (picks.length > 0 && ('slots' in changes || 'start' in changes)) {
      const meals = picks.map(pick => pick.recipe)
      savePicks(schedule(meals, { ...plan, ...changes }), changes)
    } else {
      save(changes)
    }
  }

  // How likely a recipe is to be picked: as variety says, times as the
  // pantry does, `byPantry`
  const weighWith =
    (byPantry: Weigh<RecipeSummary>) => (recipe: RecipeSummary) =>
      weigh(recipe) * byPantry(recipe)

  /**
   * Picks meals at random from `candidates`, as likely as variety and the
   * pantry, `byPantry`, make each, and schedules them.
   */
  const pick = (
    candidates: RecipeSummary[],
    byPantry: Weigh<RecipeSummary>,
  ) => {
    savePicks(
      schedule(pickMeals(candidates, plan.count, weighWith(byPantry)), plan),
    )
  }

  /**
   * Swaps one picked meal for another candidate, as likely as variety and
   * the pantry, `byPantry`, make each, keeping when it's for.
   */
  const swap = (
    index: number,
    candidates: RecipeSummary[],
    byPantry: Weigh<RecipeSummary>,
  ) => {
    const meals = swapMeal(
      picks.map(meal => meal.recipe),
      index,
      candidates,
      weighWith(byPantry),
    )
    savePicks(picks.map((meal, at) => ({ ...meal, recipe: meals[at] })))
  }

  const remove = (index: number) => {
    savePicks(picks.toSpliced(index, 1))
  }

  /** Moves one picked meal to another day or meal of the day. */
  const move = (index: number, time: Partial<MealTime>) => {
    savePicks(picks.with(index, { ...picks[index], ...time }))
  }

  const clear = () => {
    save({ picks: [] })
  }

  return { plan, start, picks, update, pick, swap, remove, move, clear }
}
