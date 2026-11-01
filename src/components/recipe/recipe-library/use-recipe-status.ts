import { useMemo } from 'react'
import { recipeStatuses } from './utils'
import { useNow } from '@/hooks/use-now'
import { useUpcomingMeals } from '@/hooks/use-planned-meals'

/**
 * Each planned recipe's status line, such as "On your plan tomorrow", by
 * recipe id, from the upcoming meals as they change and the time now.
 */
export function useRecipeStatus(): Map<number, string> {
  const meals = useUpcomingMeals()
  const now = useNow()

  return useMemo(() => recipeStatuses(meals, now), [meals, now])
}
