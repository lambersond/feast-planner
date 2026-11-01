import { useState } from 'react'
import { planFailure } from '../utils'
import { useMealPlanApis } from '@/hooks/use-planned-meals'
import { useDataApis } from '@/hooks/use-recipes'
import { MealPlanError } from '@/utils/meal-plan-api'
import type { RecipeSummary } from '@/schemas/types'
import type { MealTime } from '@/utils/types'

/**
 * Adds a recipe to the meal, then calls `onAdded`. `adding` is the id of the
 * one being added, and `error` says why the last one couldn't be.
 */
export function useAddDish({ date, slot }: MealTime, onAdded: VoidFunction) {
  const { planMeals } = useMealPlanApis()
  const { refreshRecipes } = useDataApis()
  const [adding, setAdding] = useState<number>()
  const [error, setError] = useState<string>()

  const add = async (recipe: RecipeSummary) => {
    setError(undefined)
    setAdding(recipe.id)
    try {
      await planMeals([{ recipeId: recipe.id, date, slot }])
      onAdded()
    } catch (error_) {
      // Deleted elsewhere: once the recipes reload, it drops out of the list
      if (error_ instanceof MealPlanError && error_.status === 404) {
        refreshRecipes()
      }
      setError(planFailure(error_, 'That dish couldn’t be added. Try again.'))
      setAdding(undefined)
    }
  }

  return { adding, error, add }
}
