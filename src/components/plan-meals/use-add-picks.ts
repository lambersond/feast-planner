import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toAssignments } from './utils/picks'
import { useMealPlanApis } from '@/hooks/use-planned-meals'
import { useDataApis } from '@/hooks/use-recipes'
import { errorMessage } from '@/utils/error-message'
import { MealPlanError } from '@/utils/meal-plan-api'
import type { PickedMeal } from './types'

/**
 * Adds the picks to the plan, then clears them and shows what's coming up.
 * When they can't be added, the picks stay, with what went wrong.
 */
export function useAddPicks(picks: PickedMeal[], clear: VoidFunction) {
  const router = useRouter()
  const { refreshRecipes } = useDataApis()
  const { planMeals } = useMealPlanApis()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string>()
  // Whether the page is still open when saving finishes
  const open = useRef(true)

  useEffect(() => {
    open.current = true
    return () => {
      open.current = false
    }
  }, [])

  const addToPlan = async () => {
    setSaving(true)
    setSaveError(undefined)
    try {
      await planMeals(toAssignments(picks))
    } catch (error) {
      if (error instanceof MealPlanError && error.status === 404) {
        // Deleted elsewhere: once the recipes reload, it drops out of the picks
        refreshRecipes()
        setSaveError(
          'Some of these recipes have been deleted, so they’re taken out. Add the rest to try again.',
        )
      } else {
        setSaveError(
          errorMessage(error, 'Your meals couldn’t be added. Try again.'),
        )
      }
      setSaving(false)
      return
    }
    clear()
    // The home page lists what's coming up, starting with the next meal,
    // unless the person has gone somewhere else while saving
    if (open.current) router.push('/')
  }

  return { saving, saveError, addToPlan }
}
