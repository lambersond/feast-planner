import { useState } from 'react'
import { useVariety } from '@/hooks/use-variety'
import { pickMeals } from '@/utils/pick-meals'
import type { RecipeSummary } from '@/schemas/types'

/**
 * One recipe picked for the person from what's found. `shownPick` is the
 * last one picked, unless it's since been added to the meal.
 */
export function usePickDish(found: RecipeSummary[], inMeal: Set<number>) {
  const { weigh } = useVariety()
  const [picked, setPicked] = useState<RecipeSummary>()
  const shownPick = picked && !inMeal.has(picked.id) ? picked : undefined

  // Picks from what's found, favoring recipes not had lately, and another
  // one than last time when there is another
  const pickOne = () => {
    const others = found.filter(recipe => recipe.id !== shownPick?.id)
    const [recipe] = pickMeals(others.length > 0 ? others : found, 1, weigh)
    setPicked(recipe)
  }

  return { shownPick, pickOne }
}
